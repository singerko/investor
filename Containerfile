FROM node:20

WORKDIR /app

# Install global dependencies if needed (e.g., specific npm vs)
RUN npm install -g npm@latest

# Prepare for mounting volume
CMD ["bash"]
