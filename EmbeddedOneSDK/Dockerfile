# Stage 1: Install dependencies
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Stage 2: Build the application
FROM node:20-alpine AS builder
WORKDIR /app

ARG VITE_FRANKIE_CUSTOMER_ID
ARG VITE_FRANKIE_API_KEY
ARG VITE_FRANKIE_CUSTOMER_CHILD_ID
ARG VITE_FRANKIE_BFF_URL
ARG VITE_GOOGLE_PLACES_API_KEY

ENV VITE_FRANKIE_CUSTOMER_ID=$VITE_FRANKIE_CUSTOMER_ID
ENV VITE_FRANKIE_API_KEY=$VITE_FRANKIE_API_KEY
ENV VITE_FRANKIE_CUSTOMER_CHILD_ID=$VITE_FRANKIE_CUSTOMER_CHILD_ID
ENV VITE_FRANKIE_BFF_URL=$VITE_FRANKIE_BFF_URL
ENV VITE_GOOGLE_PLACES_API_KEY=$VITE_GOOGLE_PLACES_API_KEY

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: Serve with lightweight static server
FROM node:20-alpine AS runner
WORKDIR /app
RUN npm install -g serve
COPY --from=builder /app/dist ./dist

EXPOSE 5173
CMD ["serve", "-s", "dist", "-l", "5173"]
