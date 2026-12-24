"""Local substitute for MusicGen. Return one second of 733 Hz mono WAV."""
from http.server import HTTPServer, BaseHTTPRequestHandler
import base64, json, io, wave, struct, math

buf = io.BytesIO()
with wave.open(buf, 'wb') as wav:
    wav.setparams((1, 2, 44100, 0, 'NONE', ''))
    wav.writeframes(b''.join(struct.pack('<h', int(12000*math.sin(2*math.pi*733*i/44100))) for i in range(44100)))


class Beat(BaseHTTPRequestHandler):
    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert data['prompt']
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'audio_b64': base64.b64encode(buf.getvalue()).decode(), 'device': 'QA'}).encode())


HTTPServer(('127.0.0.1', 17071), Beat).serve_forever()
