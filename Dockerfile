FROM node:20-bookworm-slim AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js tailwind.config.js postcss.config.js ./
COPY public public
COPY src src
RUN npm run build

FROM eclipse-temurin:17-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends python3 tesseract-ocr tesseract-ocr-eng ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend backend
RUN python3 backend/setup_engine.py
COPY --from=frontend /app/docs docs
ENV BIND_HOST=0.0.0.0 PORT=8765
EXPOSE 8765
CMD ["python3", "backend/server.py"]
