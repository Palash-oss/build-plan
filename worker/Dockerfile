# Blender as a Python module (bpy), for rendering plans. See README.md.
FROM python:3.13-slim-bookworm
# What bpy links against, even without a screen.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libegl1 libgl1 libgomp1 libice6 libsm6 libx11-6 libxfixes3 libxi6 libxkbcommon0 libxrender1 libxxf86vm1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /worker
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY livehome ./livehome
RUN useradd --create-home render
USER render
ENTRYPOINT ["python", "-m", "livehome"]
