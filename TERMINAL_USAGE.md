# Terminal Usage Guide - Harvest MCP with Conversations

## 🚀 Quick Setup for Terminal Users

### 1. Start the Server

```bash
cd /path/to/HarvestMCP
node api-server.mjs
```

### 2. Add These Aliases to ~/.zshrc or ~/.bashrc

```bash
# Simple aliases for basic usage
alias harvest_log='function _harvest_log() { curl -s -X POST http://localhost:3000/log -H "Content-Type: application/json" -d "{\"description\":\"$1\"}" | jq "."; }; _harvest_log'
alias harvest_ask='function _harvest_ask() { curl -s -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\":\"$1\"}" | jq "."; }; _harvest_ask'
alias harvest_projects='curl -s http://localhost:3000/projects | jq "."'
alias harvest_today='curl -s "http://localhost:3000/timesheet?date=$(date +%Y-%m-%d)" | jq "."'
```

### 3. Reload Shell and Use

```bash
source ~/.zshrc  # or source ~/.bashrc

# Usage examples
harvest_log "Log 2 hours to AI POC for backend development today"
harvest_ask "How many hours did I work this week?"
harvest_projects
harvest_today
```

## 💬 Full Conversation Features

For conversational context (like "delete that entry"), add these advanced functions:

### Advanced Setup - Full Conversation Functions

```bash
# Add to ~/.zshrc or ~/.bashrc
export HARVEST_API="http://localhost:3000"
export CONVERSATION_FILE="/tmp/harvest_conversation.json"

# Initialize conversation
harvest_init() {
    echo '[]' > $CONVERSATION_FILE
    echo "🔄 New conversation started"
}

# Add to conversation history
harvest_add_to_history() {
    local user_msg="$1"
    local assistant_msg="$2"
    local timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

    # Read current history
    local current_history=$(cat $CONVERSATION_FILE 2>/dev/null || echo '[]')

    # Add new messages (requires jq)
    echo $current_history | jq --arg user "$user_msg" --arg assistant "$assistant_msg" --arg ts "$timestamp" '
        . + [
            {"role": "user", "content": $user, "timestamp": $ts},
            {"role": "assistant", "content": $assistant, "timestamp": $ts}
        ] | if length > 20 then .[-20:] else . end
    ' > $CONVERSATION_FILE
}

# Get conversation history
harvest_get_history() {
    cat $CONVERSATION_FILE 2>/dev/null | jq -c '.[-6:] // []'
}

# Log time with conversation
harvest_log() {
    local description="$1"
    local history=$(harvest_get_history)

    echo "🕐 Logging: $description"

    local response=$(curl -s -X POST $HARVEST_API/log \
        -H "Content-Type: application/json" \
        -d "{\"description\":\"$description\",\"conversationHistory\":$history}")

    echo $response | jq '.'

    # Extract assistant response for history
    if echo $response | jq -e '.success' > /dev/null 2>&1; then
        local entry=$(echo $response | jq -r '.entry')
        local project=$(echo $entry | jq -r '.project')
        local task=$(echo $entry | jq -r '.task')
        local hours=$(echo $entry | jq -r '.hours')
        local date=$(echo $entry | jq -r '.date')
        local id=$(echo $entry | jq -r '.id')
        local notes=$(echo $entry | jq -r '.notes')

        local assistant_msg="Time logged successfully: ${hours}h on $project - $task ($date). Notes: $notes. Entry ID: $id"
        harvest_add_to_history "$description" "$assistant_msg"
    else
        local error=$(echo $response | jq -r '.message // .error')
        harvest_add_to_history "$description" "Error: $error"
    fi
}

# Ask questions with conversation
harvest_ask() {
    local question="$1"
    local history=$(harvest_get_history)

    echo "🤖 Asking: $question"

    local response=$(curl -s -X POST $HARVEST_API/ask \
        -H "Content-Type: application/json" \
        -d "{\"question\":\"$question\",\"conversationHistory\":$history}")

    echo $response | jq '.'

    # Add to conversation history
    local answer=$(echo $response | jq -r '.answer // .message')
    harvest_add_to_history "$question" "$answer"
}

# Show conversation history
harvest_history() {
    echo "📝 Conversation History:"
    cat $CONVERSATION_FILE 2>/dev/null | jq -r '.[] | "\(.role | ascii_upcase): \(.content)"' || echo "No conversation history found"
}

# Clear conversation
harvest_clear() {
    harvest_init
}
```

## 🎯 Usage Examples

### Basic Workflow

```bash
# Start conversation
harvest_init

# Log some work
harvest_log "Log 2 hours to Open Ended question for AI Development. Working on conversation features"
harvest_log "Log 1 hour to AI POC for research and analysis. Studying user requirements"

# Use conversational references
harvest_log "delete that first entry"
harvest_ask "How many hours did I log today?"
harvest_ask "Which project was the research for?"

# Check what happened
harvest_history

# Start fresh
harvest_clear
```

### Real-world Terminal Session

```bash
$ harvest_init
🔄 New conversation started

$ harvest_log "Log 3 hours to AI POC for backend development. Implemented REST API endpoints"
🕐 Logging: Log 3 hours to AI POC for backend development. Implemented REST API endpoints
{
  "success": true,
  "message": "Time logged successfully!",
  "entry": {
    "id": 2736264335,
    "project": "AI POC",
    "task": "Development - Back-End",
    "hours": 3,
    "date": "2025-08-27",
    "notes": "Implemented REST API endpoints"
  }
}

$ harvest_ask "How many hours was that?"
🤖 Asking: How many hours was that?
{
  "answer": "That was 3 hours of work on AI POC backend development.",
  "data": { ... }
}

$ harvest_log "delete that entry"
🕐 Logging: delete that entry
{
  "success": true,
  "message": "Time entry deleted successfully!",
  "deletedEntry": {
    "id": 2736264335,
    "project": "AI POC",
    "task": "Development - Back-End",
    "hours": 3,
    "date": "2025-08-27",
    "notes": "Implemented REST API endpoints"
  }
}
```

## 📋 Quick Reference Commands

```bash
# Basic commands (no conversation)
harvest_log "Log 2 hours to AI POC for development work"
harvest_ask "Which project did I work on most this week?"
harvest_projects  # List all projects
harvest_today     # Today's timesheet

# Conversation commands (maintains context)
harvest_init      # Start new conversation
harvest_history   # Show conversation
harvest_clear     # Clear conversation

# Natural language examples that work
harvest_log "delete that entry"
harvest_log "remove the last one"
harvest_ask "how many hours was that?"
harvest_ask "which project was that for?"
```

## 🔧 Prerequisites

- `jq` installed (`brew install jq` on macOS, `apt install jq` on Ubuntu)
- `curl` (usually pre-installed)
- Harvest MCP server running (`node api-server.mjs`)

## 🚨 Troubleshooting

### If conversation features don't work:

1. Check if `jq` is installed: `which jq`
2. Verify server is running: `curl http://localhost:3000/health`
3. Check conversation file: `cat /tmp/harvest_conversation.json`
4. Restart conversation: `harvest_init`

### If functions don't work:

1. Make sure you sourced the file: `source ~/.zshrc`
2. Check function is loaded: `type harvest_log`
3. Verify permissions: `ls -la /tmp/harvest_conversation.json`

### For debugging:

```bash
# Check server logs
tail -f server.log

# Test simple API call
curl -X POST http://localhost:3000/log -H "Content-Type: application/json" -d '{"description":"test"}'

# Check conversation file format
cat /tmp/harvest_conversation.json | jq '.'
```

This setup gives you powerful conversational time tracking directly in your terminal! 🚀
