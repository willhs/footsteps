FROM python:3.12-slim
WORKDIR /app
COPY *.py ./
COPY anthropology.json.gz ethnography.json.gz time_use.json ./
CMD ["python", "-u", "day_api.py"]
