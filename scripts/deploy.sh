#!/bin/bash
# Deploy upload-portal to Cloud Run
set -e

PROJECT_ID="survey-tool-488114"
REGION="europe-west1"
SERVICE_NAME="upload-portal"
API_URL="${VITE_API_URL:-https://upload-api-y32frbh4nq-ew.a.run.app}"
MAPS_KEY="${VITE_GOOGLE_MAPS_API_KEY:-}"

if [ -z "$MAPS_KEY" ]; then
  echo "⚠️  VITE_GOOGLE_MAPS_API_KEY is not set — address search will not work"
fi

echo "🔨 Building container image..."
gcloud builds submit \
  --project="$PROJECT_ID" \
  --config=cloudbuild.yaml \
  --substitutions="_VITE_API_URL=$API_URL,_VITE_GOOGLE_MAPS_API_KEY=$MAPS_KEY"

echo "🚀 Deploying to Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --image="gcr.io/$PROJECT_ID/$SERVICE_NAME" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --memory=128Mi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=3

echo ""
echo "✅ Upload portal deployed:"
gcloud run services describe "$SERVICE_NAME" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --format='value(status.url)'
