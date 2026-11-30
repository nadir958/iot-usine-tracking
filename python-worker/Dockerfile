FROM python:3.11-slim

WORKDIR /app

RUN useradd --create-home --shell /bin/bash worker

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=worker:worker . .

USER worker

CMD ["python", "-u", "main.py"]
