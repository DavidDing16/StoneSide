"""Offline rebuild. Requires Python + NumPy, Node.js, LLVM clang with wasm-ld."""
from pathlib import Path
import os
import subprocess
import sys

def run(*args):
    print('>', ' '.join(args), flush=True)
    subprocess.run(args, check=True)

if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parent)
    os.environ['OPENBLAS_NUM_THREADS']='1'
    run(sys.executable,'weights.py')
    common=['clang','--target=wasm32','-O3','-msimd128']
    tail=['-ffast-math','-fno-builtin','-nostdlib','-Wl,--no-entry','-Wl,--strip-all','-Wl,--export-memory']
    run(*common,'-mrelaxed-simd',*tail,'-o','fast.wasm','infer.c')
    run(*common,*tail,'-o','simd.wasm','infer.c')
    run('node','bundle.js')
    if '--test' in sys.argv:
        run(sys.executable,'reference.py')
        run('node','test.js')
        run('node','features-test.js')
