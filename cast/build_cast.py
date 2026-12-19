"""Build LorrieEX's cast: adult East Asian women, modelled with MPFB (MakeHuman for Blender), exported as GLB.

Run by .github/workflows/cast.yml, headless:

    blender -b --factory-startup --python cast/build_cast.py -- --out engine/assets

Why this exists: the skill's kit ships three male MakeHuman bodies (youx, neighbour, brother). The channel's
casting is adult women, so the cast is built here once and committed as engine/assets/<name>.glb, where
engine/rig.js loads them exactly like the kit's bodies (same MPFB "default" rig, same bone names).

What is built, and why each piece is there:
  body        create_human() with the macro (gender/age/race/height/weight/muscle/cupsize) set per character,
              then a few micro targets for the face, so the three read as three different women
  skin        a young Asian skin from the makehuman_system_assets pack, GAMEENGINE material (one Principled BSDF,
              which is what a GLB carries)
  rig         the MPFB "default" rig, added BEFORE any asset so clothes and hair rig to it
  assets      eyes, eyebrows, eyelashes, teeth, hair and one garment, each fitted by MPFB to this body
The GLBs are CC0 (MakeHuman system assets + the MPFB default rig), see CREDITS.md.
"""
import importlib
import os
import sys
import traceback


def dynamic_import(absolute_package_str, key):
    """MPFB ships as a Blender extension, so its absolute package name is not known ahead of time."""
    for amod in sys.modules:
        if amod.endswith(absolute_package_str):
            mpfb_mod = importlib.import_module(amod)
            if not hasattr(mpfb_mod, key):
                raise AttributeError(f"Module {amod} does not have attribute {key}")
            return getattr(mpfb_mod, key)
    raise ValueError(f"No module found with name ending in {absolute_package_str}")


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out, pack = "engine/assets", None
    for i, a in enumerate(argv):
        if a == "--out" and i + 1 < len(argv):
            out = argv[i + 1]
        if a == "--pack" and i + 1 < len(argv):
            pack = argv[i + 1]
    return out, pack


def install_pack(zip_path):
    """Install an MPFB asset pack with MPFB's own installer, which knows every layout it ships in."""
    AssetService = dynamic_import("mpfb.services.assetservice", "AssetService")
    LocationService = dynamic_import("mpfb.services.locationservice", "LocationService")
    target = LocationService.get_user_data()
    print("installing", zip_path, "into", target)
    ok, status, fixed, details = AssetService.install_asset_pack_zip(zip_path, target, "FIX")
    print("pack install:", ok, status, "fixed" if fixed else "", details)
    if not ok:
        raise SystemExit(f"could not install the asset pack: {status}")
    AssetService.update_all_asset_lists()


def enable_mpfb():
    import bpy
    # the extension repo id is user_default unless the workflow installed it elsewhere
    for name in list(bpy.context.preferences.addons.keys()):
        if name.endswith("mpfb"):
            print("MPFB already enabled as", name)
            return
    for module in ("bl_ext.user_default.mpfb", "mpfb"):
        try:
            bpy.ops.preferences.addon_enable(module=module)
            print("enabled MPFB as", module)
            return
        except Exception as e:                      # noqa: BLE001 - report and try the next name
            print("could not enable", module, ":", e)
    raise SystemExit("MPFB is not enabled: install it with 'blender --command extension install-file'")


# The three women. Each is the same pipeline with a different phenotype, skin, hair and garment, so they read
# as three people rather than one body recoloured three times.
CAST = [
    {
        "name": "lorrie",           # the channel's guide: late 20s, neat black bob, slim
        "macro": {"gender": 1.0, "age": 0.30, "muscle": 0.30, "weight": 0.30, "proportions": 0.55,
                  "height": 0.52, "cupsize": 0.45, "firmness": 0.55},
        "skin": "young_asian_female",
        "hair": "bob01",
        "clothes": "female_casualsuit01",
        "shoes": "shoes01",
        # a light hand on the face: a smaller nose, higher cheekbones, larger eyes, a narrower chin
        "face": [("nose/nose-scale-vert-decr", 0.35), ("cheek/cheek-volume-incr", 0.30),
                 ("eye/eye-size-incr", 0.35), ("chin/chin-width-decr", 0.30)],
    },
    {
        "name": "rider",            # the taller reenactment figure: ponytail, fuller figure
        "macro": {"gender": 1.0, "age": 0.36, "muscle": 0.38, "weight": 0.42, "proportions": 0.48,
                  "height": 0.58, "cupsize": 0.55, "firmness": 0.50},
        "skin": "young_asian_female",
        "hair": "ponytail01",
        "clothes": "female_elegantsuit01",
        "shoes": "shoes03",
        "face": [("nose/nose-scale-vert-decr", 0.20), ("cheek/cheek-volume-incr", 0.40),
                 ("eye/eye-size-incr", 0.25), ("chin/chin-width-decr", 0.15)],
    },
    {
        "name": "court",            # the courtly figure: long hair, a softer, rounder face
        "macro": {"gender": 1.0, "age": 0.40, "muscle": 0.32, "weight": 0.38, "proportions": 0.45,
                  "height": 0.50, "cupsize": 0.58, "firmness": 0.45},
        "skin": "young_asian_female",
        "hair": "long01",
        "clothes": "female_elegantsuit01",
        "shoes": "shoes03",
        "face": [("nose/nose-scale-horiz-decr", 0.25), ("cheek/cheek-volume-incr", 0.35),
                 ("eye/eye-size-incr", 0.30), ("chin/chin-width-decr", 0.25)],
    },
]


def main():
    import bpy
    out_dir, pack = args()
    enable_mpfb()
    if pack:
        install_pack(os.path.abspath(pack))

    HumanService = dynamic_import("mpfb.services.humanservice", "HumanService")
    AssetService = dynamic_import("mpfb.services.assetservice", "AssetService")
    TargetService = dynamic_import("mpfb.services.targetservice", "TargetService")
    LocationService = dynamic_import("mpfb.services.locationservice", "LocationService")

    print("data roots:", AssetService.get_available_data_roots())
    if not AssetService.system_assets_pack_is_installed():
        raise SystemExit("the makehuman system assets pack is not installed: see .github/workflows/cast.yml")
    print("asset packs:", AssetService.get_pack_names())

    targets_root = LocationService.get_mpfb_data("targets")
    os.makedirs(out_dir, exist_ok=True)
    made = []

    for who in CAST:
        print(f"\n===== {who['name']}")
        # a fresh file per character: leftover bodies would be exported into the GLB
        bpy.ops.wm.read_factory_settings(use_empty=True)

        macro = TargetService.get_default_macro_info_dict()
        macro.update(who["macro"])
        macro["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
        basemesh = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True)

        for target_name, weight in who["face"]:
            path = os.path.join(targets_root, target_name + ".target.gz")
            if not os.path.exists(path):
                print("  (no such target, skipped:", target_name + ")")
                continue
            try:
                TargetService.load_target(basemesh, path, weight=weight)
            except Exception as e:                  # noqa: BLE001 - a missing target must not sink the build
                print("  target failed", target_name, e)

        skin = AssetService.find_asset_absolute_path(who["skin"] + ".mhmat", asset_subdir="skins")
        if skin is None:
            raise SystemExit(f"no skin {who['skin']}.mhmat in the installed packs")
        HumanService.set_character_skin(skin, basemesh, skin_type="GAMEENGINE")
        print("  skin", skin)

        # the rig first: MPFB rigs anything added after it to this armature
        rig = HumanService.add_builtin_rig(basemesh, "default")
        if rig is None:
            raise SystemExit("could not add the MPFB default rig")

        for subdir, fname, atype in [("eyes", "high-poly.mhclo", "Eyes"),
                                     ("eyebrows", "eyebrow001.mhclo", "Eyebrows"),
                                     ("eyelashes", "eyelashes01.mhclo", "Eyelashes"),
                                     ("teeth", "teeth_base.mhclo", "Teeth"),
                                     ("hair", who["hair"] + ".mhclo", "Hair"),
                                     ("clothes", who["clothes"] + ".mhclo", "Clothes"),
                                     ("clothes", who["shoes"] + ".mhclo", "Clothes")]:
            path = AssetService.find_asset_absolute_path(fname, asset_subdir=subdir)
            if path is None:
                print("  (missing asset, skipped:", subdir + "/" + fname + ")")
                continue
            try:
                HumanService.add_mhclo_asset(path, basemesh, asset_type=atype, material_type="GAMEENGINE")
                print("  added", subdir + "/" + fname)
            except Exception as e:                  # noqa: BLE001
                print("  asset failed", subdir + "/" + fname, e)

        # everything the character owns, selected for the export: the rig and every mesh parented under it
        bpy.ops.object.select_all(action="DESELECT")
        root = rig if rig else basemesh
        root.select_set(True)
        for o in root.children_recursive:
            o.select_set(True)
        if basemesh.name not in [o.name for o in root.children_recursive]:
            basemesh.select_set(True)
        bpy.context.view_layer.objects.active = root

        dest = os.path.join(out_dir, who["name"] + ".glb")
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(dest), export_format="GLB", use_selection=True,
                                  export_apply=True, export_skins=True, export_animations=False,
                                  export_yup=True, export_materials="EXPORT")
        size = os.path.getsize(dest)
        print(f"  wrote {dest} ({size / 1e6:.1f} MB)")
        made.append((who["name"], size))

    print("\nbuilt:", made)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:                               # noqa: BLE001 - a Blender script dies silently otherwise
        traceback.print_exc()
        raise SystemExit(1)
