# Use lightweight Node image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files first (better caching)
COPY package*.json ./

# Install dependencies
RUN npm install --omit=dev

# Copy project files
COPY . .

# Create non-root user for security
RUN addgroup -S nodeapp && adduser -S nodeuser -G nodeapp

# Set permissions
RUN chown -R nodeuser:nodeapp /app

# Use non-root user
USER nodeuser

# Expose API port
EXPOSE 3000

# Start the server
CMD ["node", "server.js"]