# DiscordBotChiisana

Discord bot for managing scanlation groups, tracking assignments, and handling payments.

## Services Needed
- Node.js (v18 or higher) or Bun runtime
- MongoDB (Database)
- Discord Developer Portal account

## Deployment Options

### Docker Deployment (Recommended for VPS)
1. Create a `.env` file with required variables:
   ```env
   TOKEN=your_discord_bot_token
   CLIENT_ID=your_client_id
   USER_STATUS_ALLOWED_ROLES=role_id1,role_id2
   UPDATES_CHANNEL=channel_id1,channel_id2
   ```

2. Start services with Docker Compose:
   ```bash
   docker-compose up -d
   ```

3. Deploy slash commands (one-time setup):
   ```bash
   docker-compose exec bot bun run deploy-commands.js
   ```

4. View logs:
   ```bash
   docker-compose logs -f bot
   ```

The Docker setup includes MongoDB and uses Bun runtime for better performance and lower memory usage.

#### Docker Management Commands
```bash
# Stop the bot
docker-compose stop

# Restart the bot
docker-compose restart bot

# Update and rebuild
docker-compose down
docker-compose up -d --build

# Remove all containers and volumes
docker-compose down -v
```

### Local Development
1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up MongoDB locally or use a cloud instance.

3. Configure environment:
   - Copy `.env.example` to `.env`.
   - Fill in your `TOKEN`, `CLIENT_ID`, and `MONGODB_URI`.
   - Configure IDs for `USER_STATUS_ALLOWED_ROLES` and `UPDATES_CHANNEL`.

4. Register slash commands:
   ```bash
   npm run deploy
   ```

5. Start the bot:
   ```bash
   npm start
   ```

## Discord Permissions & Setup
To invite the bot to your server, generate an OAuth2 URL in the Discord Developer Portal with the following settings:

### Scopes
- `bot`
- `applications.commands`

https://discord.com/api/oauth2/authorizeclient_id=[CLIENT_ID]&permissions=93248&scope=bot%20applications.commands

### Bot Permissions
- View Channels
- Send Messages
- Embed Links
- Attach Files
- Use Slash Commands
- Manage Messages (optional, for /clear)

## Environment Variables
- `TOKEN`: Your Discord bot token.
- `CLIENT_ID`: The application ID of your bot.
- `USER_STATUS_ALLOWED_ROLES`: Role IDs that can access administrative commands (comma-separated).
- `UPDATES_CHANNEL`: Channel IDs for update notifications (comma-separated).
- `MONGODB_URI`: MongoDB connection string (only needed for local development; Docker handles this automatically).

## Security Notes
- Change the MongoDB password in `docker-compose.yml` before deploying to production.
- Never commit your `.env` file to version control.
