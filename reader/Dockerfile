FROM python:3.12-slim
RUN useradd -m -u 10001 reader
WORKDIR /app
COPY prompt.py reader.py ./
USER reader
EXPOSE 8080
CMD ["python3", "-u", "reader.py"]
