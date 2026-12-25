"""Build the LorrieEX cast: five adult Asian women, modelled with MPFB (MakeHuman for Blender), exported as GLB.

This build carries the corrected shape targets from the pack's own list — torso/measure-waist-circ-decr,
torso/measure-hips-circ-incr, torso/measure-bust-circ-incr, torso/measure-waisttohip-dist-decr and
buttocks/buttocks-volume-incr — for the five women of the cast.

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
    """Install the MakeHuman system assets pack into MPFB's asset library.

    MPFB 2.0.18 (the current release) has no AssetService.install_asset_pack_zip: that is the newer master
    docs. So try it if it is there, then the operator, and otherwise unpack the pack into MPFB's user data
    directory, which is one of the asset roots it searches. Fails loudly if no skin can be found afterwards.
    """
    import bpy
    import zipfile
    AssetService = dynamic_import("mpfb.services.assetservice", "AssetService")
    LocationService = dynamic_import("mpfb.services.locationservice", "LocationService")
    target = LocationService.get_user_data()
    print("installing", zip_path, "into", target)
    done = False
    if hasattr(AssetService, "install_asset_pack_zip"):
        ok, status, fixed, details = AssetService.install_asset_pack_zip(zip_path, target, "FIX")
        print("pack install:", ok, status, "fixed" if fixed else "", details)
        done = bool(ok)
    if not done and hasattr(bpy.ops, "mpfb") and hasattr(bpy.ops.mpfb, "load_pack_from_zip_file"):
        try:
            bpy.ops.mpfb.load_pack_from_zip_file(filepath=zip_path)
            done = True
            print("pack installed with the load_pack_from_zip_file operator")
        except Exception as e:                      # noqa: BLE001
            print("load_pack_from_zip_file failed:", e)
    if not done:
        # unpack by hand: find the folder in the zip that holds the asset type dirs (skins/, eyes/, ...) and
        # copy everything under it into MPFB's user data directory, which its asset roots include
        with zipfile.ZipFile(zip_path) as z:
            names = z.namelist()
            kinds = ("skins/", "eyes/", "hair/", "clothes/", "eyebrows/", "eyelashes/", "teeth/", "tongue/")
            base = None
            for n in names:
                for k in kinds:
                    if n.endswith(k) or n.endswith(k[:-1]):
                        b = n[:len(n) - len(k)]
                        base = b if base is None or len(b) < len(base) else base
            if base is None:
                raise SystemExit("the asset pack holds no skins/ or eyes/ folder: " + ", ".join(names[:20]))
            n_ok = 0
            for n in names:
                if not n.startswith(base) or n.endswith("/"):
                    continue
                dest = os.path.join(target, n[len(base):])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with z.open(n) as src, open(dest, "wb") as out:
                    out.write(src.read())
                n_ok += 1
            print(f"unpacked {n_ok} files from '{base}' into {target}")
    if hasattr(AssetService, "update_all_asset_lists"):
        AssetService.update_all_asset_lists()
    print("data roots:", AssetService.get_available_data_roots())
    print("packs:", AssetService.get_pack_names() if hasattr(AssetService, "get_pack_names") else "(no pack list)")
    skins = AssetService.list_mhmat_assets("skins") if hasattr(AssetService, "list_mhmat_assets") else []
    print("skins found:", [os.path.basename(p) for p in skins][:12], "...")
    if not skins:
        raise SystemExit("no skins found after installing the pack: check the asset roots above")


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


# The five women. Each is the same pipeline with a different phenotype, skin, hair and garment, so they read as
# five people rather than one body recoloured. All five are styled as glamorous adult women: a narrow waist against
# wide hips and a fuller bust (cupsize up, weight down, proportions toward the hip), long legs, large eyes, high
# cheekbones, a small straight nose and a soft chin. The heritage each one carries is set by her face targets, her
# colouring (skin, hair, brow) and, in the film, her makeup: Thai, Chinese, Japanese, Korean, Vietnamese.
CAST = [
    {
        "name": "lorrie",           # Korean, the channel's guide: late 20s, neat black bob
        "heritage": "Korean",
        "macro": {"gender": 0.0, "age": 0.51, "muscle": 0.34, "weight": 0.43, "proportions": 0.68,
                  "height": 0.54, "cupsize": 0.58, "firmness": 0.62},
        "skin": "young_asian_female",
        "hair": "bob01",
        "clothes": "female_casualsuit01",
        "shoes": "shoes01",
        "face": [("nose/nose-scale-vert-decr", 0.35), ("cheek/l-cheek-volume-incr", 0.30),
                 ("cheek/r-cheek-volume-incr", 0.30), ("eyes/l-eye-scale-incr", 0.40),
                 ("eyes/r-eye-scale-incr", 0.40), ("chin/chin-width-decr", 0.30),
                 ("mouth/mouth-cupidsbow-incr", 0.25)],
        # the figure the channel casts: a narrow waist over wide hips, a fuller bust and seat, long legs. Names
        # are MakeHuman targets; any the pack does not carry is skipped and logged, never fatal.
        "shape": [("torso/measure-waist-circ-decr", 0.55), ("torso/measure-hips-circ-incr", 0.60),
                  ("torso/measure-bust-circ-incr", 0.50), ("torso/measure-waisttohip-dist-decr", 0.30),
                  ("buttocks/buttocks-volume-incr", 0.55), ("breast/breast-volume-vert-up", 0.40),
                  ("breast/breast-point-incr", 0.30), ("legs/measure-thigh-circ-incr", 0.30)],
    },
    {
        "name": "rider",            # Chinese, the taller reenactment figure: ponytail, long-legged
        "heritage": "Chinese",
        "macro": {"gender": 0.0, "age": 0.56, "muscle": 0.46, "weight": 0.47, "proportions": 0.76,
                  "height": 0.62, "cupsize": 0.62, "firmness": 0.58},
        "skin": "young_asian_female",
        "hair": "ponytail01",
        "clothes": "female_elegantsuit01",
        "shoes": "shoes03",
        "face": [("nose/nose-scale-vert-decr", 0.20), ("cheek/l-cheek-volume-incr", 0.40),
                 ("cheek/r-cheek-volume-incr", 0.40), ("eyes/l-eye-scale-incr", 0.30),
                 ("eyes/r-eye-scale-incr", 0.30), ("chin/chin-width-decr", 0.15),
                 ("mouth/mouth-cupidsbow-incr", 0.15)],
        "shape": [("torso/measure-waist-circ-decr", 0.45), ("torso/measure-hips-circ-incr", 0.60),
                  ("torso/measure-bust-circ-incr", 0.45), ("torso/measure-waisttohip-dist-decr", 0.30),
                  ("buttocks/buttocks-volume-incr", 0.55), ("breast/breast-volume-vert-up", 0.40),
                  ("breast/breast-point-incr", 0.30), ("legs/measure-thigh-circ-incr", 0.35)],
    },
    {
        "name": "court",            # Japanese, the courtly figure: long hair, a soft round face
        "heritage": "Japanese",
        "macro": {"gender": 0.0, "age": 0.59, "muscle": 0.32, "weight": 0.49, "proportions": 0.61,
                  "height": 0.50, "cupsize": 0.64, "firmness": 0.55},
        "skin": "young_asian_female",
        "hair": "long01",
        "clothes": "female_elegantsuit01",
        "shoes": "shoes03",
        "face": [("nose/nose-scale-horiz-decr", 0.25), ("cheek/l-cheek-volume-incr", 0.35),
                 ("cheek/r-cheek-volume-incr", 0.35), ("eyes/l-eye-scale-incr", 0.35),
                 ("eyes/r-eye-scale-incr", 0.35), ("chin/chin-width-decr", 0.25),
                 ("mouth/mouth-cupidsbow-decr", 0.20)],
        "shape": [("torso/measure-waist-circ-decr", 0.50), ("torso/measure-hips-circ-incr", 0.55),
                  ("torso/measure-bust-circ-incr", 0.50), ("torso/measure-waisttohip-dist-decr", 0.34),
                  ("buttocks/buttocks-volume-incr", 0.60), ("breast/breast-volume-vert-up", 0.45),
                  ("breast/breast-point-incr", 0.25), ("legs/measure-thigh-circ-incr", 0.30)],
    },
    {
        "name": "sana",             # Thai: warm skin, high cheekbones, a fuller mouth, long hair
        "heritage": "Thai",
        "macro": {"gender": 0.0, "age": 0.53, "muscle": 0.39, "weight": 0.51, "proportions": 0.65,
                  "height": 0.48, "cupsize": 0.66, "firmness": 0.60},
        "skin": "young_asian_female",
        "hair": "long01",
        "clothes": "female_casualsuit01",
        "shoes": "shoes03",
        "face": [("cheek/l-cheek-volume-incr", 0.45), ("cheek/r-cheek-volume-incr", 0.45),
                 ("nose/nose-scale-horiz-decr", 0.20), ("eyes/l-eye-scale-incr", 0.32),
                 ("eyes/r-eye-scale-incr", 0.32), ("chin/chin-width-decr", 0.20),
                 ("mouth/mouth-cupidsbow-incr", 0.35)],
        "shape": [("torso/measure-waist-circ-decr", 0.50), ("torso/measure-hips-circ-incr", 0.65),
                  ("torso/measure-bust-circ-incr", 0.55), ("torso/measure-waisttohip-dist-decr", 0.32),
                  ("buttocks/buttocks-volume-incr", 0.60), ("breast/breast-volume-vert-up", 0.45),
                  ("breast/breast-point-incr", 0.30), ("legs/measure-thigh-circ-incr", 0.35)],
    },
    {
        "name": "linh",             # Vietnamese: petite and fine-boned, straight brows, long straight hair
        "heritage": "Vietnamese",
        "macro": {"gender": 0.0, "age": 0.55, "muscle": 0.31, "weight": 0.41, "proportions": 0.70,
                  "height": 0.44, "cupsize": 0.56, "firmness": 0.66},
        "skin": "young_asian_female",
        "hair": "ponytail01",
        "clothes": "female_elegantsuit01",
        "shoes": "shoes01",
        "face": [("nose/nose-scale-vert-decr", 0.30), ("nose/nose-scale-horiz-decr", 0.22),
                 ("cheek/l-cheek-volume-incr", 0.22), ("cheek/r-cheek-volume-incr", 0.22),
                 ("eyes/l-eye-scale-incr", 0.38), ("eyes/r-eye-scale-incr", 0.38),
                 ("chin/chin-width-decr", 0.32)],
        "shape": [("torso/measure-waist-circ-decr", 0.55), ("torso/measure-hips-circ-incr", 0.50),
                  ("torso/measure-bust-circ-incr", 0.40), ("torso/measure-waisttohip-dist-decr", 0.30),
                  ("buttocks/buttocks-volume-incr", 0.45), ("breast/breast-volume-vert-up", 0.30),
                  ("legs/measure-thigh-circ-incr", 0.25)],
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
    if hasattr(AssetService, "system_assets_pack_is_installed") and not AssetService.system_assets_pack_is_installed():
        raise SystemExit("the makehuman system assets pack is not installed: see .github/workflows/cast.yml")

    def find_asset(fname, subdir):
        """Locate one asset file by name, or None. MPFB 2.0.18 has no find_asset_absolute_path, so this also scans
        the asset roots, which is the same search that function does."""
        if hasattr(AssetService, "find_asset_absolute_path"):
            p = AssetService.find_asset_absolute_path(fname, asset_subdir=subdir)
            if p:
                return p
        for r in AssetService.get_available_data_roots():
            p = os.path.join(r, subdir, fname)
            if os.path.exists(p):
                return p
            for dirpath, _dirs, files in os.walk(os.path.join(r, subdir)):
                if fname in files:
                    return os.path.join(dirpath, fname)
        return None

    targets_root = None
    if hasattr(LocationService, "get_mpfb_data"):
        targets_root = LocationService.get_mpfb_data("targets")
    else:
        for r in AssetService.get_available_data_roots():
            if os.path.isdir(os.path.join(r, "targets")):
                targets_root = os.path.join(r, "targets")
                break
    print("targets:", targets_root)
    # Print the body-shape targets this pack really carries. Their names were guessed once and four of six were
    # wrong, so the build silently skipped them and the figures came out slim; a list in the log ends the guessing.
    if targets_root:
        want = ("hip", "waist", "breast", "butt", "thigh", "stomach", "torso", "cup", "pelvis", "leg")
        seen = set()
        for dirpath, _dirs, files in os.walk(targets_root):
            group = os.path.basename(dirpath).lower()
            for f in files:
                if not f.endswith(".target.gz"):
                    continue
                low = f.lower()
                if any(k in low for k in want) or any(k in group for k in want):
                    seen.add(os.path.join(group, f[:-len(".target.gz")]))
        for n in sorted(seen):
            print("TARGET", n)
        print("targets listed:", len(seen))
        # the log gets truncated before the list on a long build, so write it where it can be read afterwards
        try:
            here = os.path.dirname(os.path.abspath(__file__))
            with open(os.path.join(here, "targets.txt"), "w", encoding="utf-8") as fh:
                fh.write("\n".join(sorted(seen)) + "\n")
            print("wrote", os.path.join(here, "targets.txt"))
        except OSError as e:                        # noqa: BLE001 - a report must not sink a build
            print("could not write targets.txt:", e)
    os.makedirs(out_dir, exist_ok=True)
    made = []

    for who in CAST:
        print(f"\n===== {who['name']}")
        # a fresh file per character: leftover bodies would be exported into the GLB
        bpy.ops.wm.read_factory_settings(use_empty=True)

        macro = TargetService.get_default_macro_info_dict()
        macro.update(who["macro"])
        # MPFB 2.0.18 macrodetails/macro.json: female at 0, young adult at 0.5.
        if macro['age'] < 0.5 or macro['gender'] != 0.0:
            raise ValueError(f"Unexpected cast preset for {who['name']}")
        macro["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
        basemesh = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True)
        basemesh.name = basemesh.data.name = "body"

        for target_name, weight in (who["face"] + who.get("shape", [])):
            if target_name in ("torso/measure-bust-circ-incr", "buttocks/buttocks-volume-incr"):
                weight = min(0.70, weight + 0.09)
            if not targets_root:
                break
            path = os.path.join(targets_root, target_name + ".target.gz")
            if not os.path.exists(path):
                # the system assets pack keeps targets in grouped folders (nose/, cheek/, eye/, chin/)
                found = None
                for dirpath, _dirs, files in os.walk(targets_root):
                    if os.path.basename(target_name) + ".target.gz" in files and dirpath.endswith(os.path.dirname(target_name)):
                        found = os.path.join(dirpath, os.path.basename(target_name) + ".target.gz")
                        break
                if found:
                    path = found
                else:
                    print("  (no such target, skipped:", target_name + ")")
                    continue
            try:
                TargetService.load_target(basemesh, path, weight=weight)
            except Exception as e:                  # noqa: BLE001 - a missing target must not sink the build
                print("  target failed", target_name, e)

        skin = find_asset(who["skin"] + ".mhmat", "skins")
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
            path = find_asset(fname, subdir)
            if path is None:
                print("  (missing asset, skipped:", subdir + "/" + fname + ")")
                continue
            try:
                before = {o.as_pointer() for o in bpy.data.objects if o.type == 'MESH'}
                HumanService.add_mhclo_asset(path, basemesh, asset_type=atype, material_type="GAMEENGINE")
                role = os.path.splitext(fname)[0]
                if subdir == 'clothes':
                    role = 'shoes' if role == who['shoes'] else 'suit'
                for obj in bpy.data.objects:
                    if obj.type == 'MESH' and obj.as_pointer() not in before:
                        obj.name = obj.data.name = role
                print("  added", subdir + "/" + fname)
            except Exception as e:                  # noqa: BLE001
                print("  asset failed", subdir + "/" + fname, e)

        # The engine finds the body, the clothes and the shoes by name (engine/rig.js: /body/, /suit/, /shoes/).
        # MPFB named every asset object after the shared basemesh ("base", "base.001", ...), so the old rename
        # pass turned the whole character into "body" and the engine could no longer tell the built-in suit or
        # shoes from skin. Each asset is now named from the file it came from (eyes stay "high-poly" so the
        # transparent-eye material rule still finds them; clothes become "suit"; shoes become "shoes").
        roles = {o.name for o in bpy.data.objects if o.type == 'MESH'}
        missing = {'body', 'suit', 'shoes', 'high-poly', 'eyebrow001', 'eyelashes01', who['hair']} - roles
        if missing:
            raise RuntimeError(f"{who['name']} missing mesh roles: {sorted(missing)}")
        # Keep the skin under removable clothing intact when glTF applies modifiers.
        for mod in basemesh.modifiers:
            if mod.type == 'MASK' and any(key in (mod.name + mod.vertex_group).lower() for key in ('suit', 'shoes')):
                mod.show_viewport = mod.show_render = False
        print('  meshes:', sorted(roles))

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
