#!/usr/bin/env python3
"""Install the pinned engine, build React, and open the local demo."""
import pathlib,subprocess,sys,shutil,os,webbrowser,threading
ROOT=pathlib.Path(__file__).resolve().parents[1]
if not shutil.which('java'):sys.exit('Install Java 17+ and reopen your terminal.')
npm=shutil.which('npm')
if not npm:sys.exit('Install Node.js (including npm) and reopen your terminal.')
if not shutil.which('tesseract'):print('Tesseract is missing. Install it with English data before using OCRSTREAM.')
subprocess.run([sys.executable,str(ROOT/'backend/setup_engine.py')],check=True)
if not (ROOT/'node_modules').exists():subprocess.run([npm,'ci'],cwd=ROOT,check=True)
subprocess.run([npm,'run','build'],cwd=ROOT,check=True)
port=os.environ.get('PORT','8765')
threading.Timer(1.5,lambda:webbrowser.open('http://127.0.0.1:'+port+'/#demo')).start()
try:subprocess.run([sys.executable,str(ROOT/'backend/server.py')],check=True)
except KeyboardInterrupt:pass
