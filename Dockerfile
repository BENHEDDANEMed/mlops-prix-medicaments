# Image de base : Python 3.14 leger (meme version que nos postes)
FROM python:3.14-slim

WORKDIR /app

# 1. Dependances d'abord : cette couche reste en cache tant que
#    requirements-service.txt ne change pas
COPY requirements-service.txt .
RUN pip install --no-cache-dir -r requirements-service.txt

# 2. Code du pipeline utilise par le vrai modele (T21) : contrat, explicateur SHAP, reglages
COPY params.yaml .
COPY src/ src/

# 2. Code ensuite : modifier main.py ne reinstalle pas les dependances
COPY service/ service/

# 3. Version de l'image, lue par /health (T20) :
#    docker build --build-arg VERSION_API=2.0 -t prix-api:2.0 .
ARG VERSION_API=dev
ENV VERSION_API=${VERSION_API}

EXPOSE 8000
CMD ["uvicorn", "service.main:app", "--host", "0.0.0.0", "--port", "8000"]