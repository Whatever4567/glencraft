#!/usr/bin/env python3
"""Rebuilds ktx2loader-r128.js: ONE classic (non-module) script that adds THREE.KTX2Loader to the game's embedded three r128.
Inputs are the unmodified three@0.128.0 files from npm (MIT): examples/js/loaders/BasisTextureLoader.js (classic),
examples/jsm/loaders/KTX2Loader.js, examples/jsm/libs/ktx-parse.module.js, examples/jsm/libs/zstddec.module.js (ES modules, wrapped here).
Usage: python3 build.py DIR_WITH_THE_FOUR_SOURCES   (files: BasisTextureLoader.js jsm_KTX2Loader.js jsm_ktx-parse.module.js jsm_zstddec.module.js)"""
import re, sys, os
d = sys.argv[1]
rd = lambda n: open(os.path.join(d, n), encoding='utf8').read()
basis = rd('BasisTextureLoader.js')
ktxp = rd('jsm_ktx-parse.module.js')
m = re.search(r'export\{([^}]*)\}\s*;?\s*$', ktxp.strip())
pairs = [p.split(' as ') for p in m.group(1).split(',')]
ktxp = ktxp[:ktxp.rindex('export{')] + 'return {' + ','.join('%s:%s' % (b.strip(), a.strip()) for a, b in pairs) + '};'
zs = rd('jsm_zstddec.module.js').replace('export class ZSTDDecoder', 'class ZSTDDecoder') + '\nreturn {ZSTDDecoder:ZSTDDecoder};'
k = rd('jsm_KTX2Loader.js')
k = re.sub(r"import \{[^}]*\} from 'three';", "const {CompressedTexture, CompressedTextureLoader, FileLoader, LinearEncoding, sRGBEncoding} = THREE;", k, count=1)
k = re.sub(r"import \{[^}]*\} from '../libs/ktx-parse.module.js';", "const {read: readKTX, KTX2ChannelETC1S, KTX2ChannelUASTC, KTX2Flags, KTX2Model, KTX2SupercompressionScheme, KTX2Transfer} = KTXP;", k, count=1)
k = k.replace("import { BasisTextureLoader } from './BasisTextureLoader.js';", "const BasisTextureLoader = THREE.BasisTextureLoader;")
k = k.replace("import { ZSTDDecoder } from '../libs/zstddec.module.js';", "const ZSTDDecoder = ZSTD.ZSTDDecoder;")
k = k.replace("export { KTX2Loader };", "THREE.KTX2Loader = KTX2Loader;")
assert 'import ' not in k.replace('important', '') and 'export ' not in k
out = ("/* GLX-KTX2PLAYER vendored loader: THREE.KTX2Loader for three r128 (embedded r128 has none). Built by build.py from the unmodified\n"
       "   three@0.128.0 npm files (MIT). Needs basis_transcoder.js/.wasm next to it. Loaded lazily, only when a KTX2 player GLB is requested. */\n"
       "(function () {\n'use strict';\nif (!window.THREE || THREE.KTX2Loader) return;\n"
       "const KTXP = (function () {\n" + ktxp + "\n})();\n"
       "const ZSTD = (function () {\n" + zs + "\n})();\n"
       + basis + "\n(function () {\n" + k + "\n})();\n})();\n")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ktx2loader-r128.js'), 'w', encoding='utf8').write(out)
print('ktx2loader-r128.js', len(out))
