# Stateless streaming Eliaa dynamic TTS container (Apache-2.0 model, isolated GPL-3.0 eSpeak filter).
# Ready for Cloudflare Containers (Workers Paid), Google Cloud Run, Hugging Face Spaces (Docker), or self-hosted CPU.
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg nodejs ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir onnxruntime numpy

WORKDIR /app
# Copy Eliaa assets from the repository root (run: docker build -f services/eliaa-tts/Dockerfile .)
COPY assets/site/eliaa/ /app/eliaa/
COPY services/eliaa-tts/phonemize_daemon.mjs /app/phonemize_daemon.mjs
COPY services/eliaa-tts/server.py /app/server.py

# Reassemble eliaa.onnx from its 7 committed parts and remove the split copies inside the image
RUN cat /app/eliaa/model/eliaa.onnx.part.0* > /app/eliaa.onnx \
    && rm -rf /app/eliaa/model \
    && useradd --create-home --uid 10001 eliaa \
    && chown -R eliaa:eliaa /app

USER eliaa
ENV HOST=0.0.0.0 PORT=8080 ORT_THREADS=4 MP3_BITRATE=32k \
    ELIAA_MODEL=/app/eliaa.onnx ELIAA_DIR=/app/eliaa
EXPOSE 8080
CMD ["python3", "/app/server.py"]
