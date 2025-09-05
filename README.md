# Harvest AI Timesheet Assistant

A comprehensive AI-powered timesheet management system that provides both a modern web interface and MCP server for natural language time tracking with Harvest API integration.

## 🌟 Key Features

### 🤖 Advanced Natural Language Processing

- **Smart Date Parsing**: Understands complex date ranges like "Monday to Thursday", "this week", "last 3 days"
- **Multi-day Time Logging**: Automatically distributes hours across date ranges
- **Intelligent Project/Task Matching**: Fuzzy matching finds projects even with partial names
- **Conversational Context**: Maintains conversation history for natural follow-ups
- **Comprehensive Command Support**: Over 50+ natural language command patterns supported

### 🎯 Core Capabilities

- **Time Entry Management**: Log, edit, delete, and query time entries
- **Multi-day Operations**: "Add 10 hours to AI POC from Monday to Thursday"
- **Smart Analytics**: AI-powered insights and reporting
- **Project Management**: List, analyze, and manage project time allocation
- **Real-time Web Interface**: Modern dark theme with instant feedback

### � Technical Features

- **TypeScript/Node.js Backend**: Robust API server with comprehensive error handling
- **OpenAI Integration**: GPT-3.5-turbo for natural language processing
- **Chrono-node Date Parsing**: Advanced date understanding capabilities
- **MCP Protocol Support**: Compatible with Claude Desktop and other MCP clients
- **RESTful API**: Full HTTP API for web interface integration

## Installation & Setup

### Prerequisites

- **Node.js 20.18.0 or higher** (tested with v20.18.0)
- **npm** (comes with Node.js)
- **jq** (optional but recommended for terminal usage) - Install with `brew install jq` (macOS) or `apt-get install jq` (Ubuntu)
- **Harvest account** with API access
- **Harvest Personal Access Token** and Account ID
- **OpenAI API key** (optional - system works with mock AI service)
- **Git** (for cloning the repository)

#### Getting Harvest API Credentials

1. **Log into your Harvest account**
2. **Go to Developers → Personal Access Tokens**
3. **Create a new token** with the following permissions:
   - Time entries: Read/Write
   - Projects: Read
   - Tasks: Read
   - Users: Read
4. **Copy your Account ID** (found in the API documentation section)
5. **Copy your Personal Access Token**

#### Getting OpenAI API Key (Optional)

1. **Visit:** https://platform.openai.com/api-keys
2. **Create a new API key**
3. **Copy the key** (starts with `sk-proj-...` or `sk-...`)
4. **Note:** Set to `"mock"` in `.env` file to use built-in AI simulation instead

### Installation

1. **Clone the repository:**

   ```bash
   git clone <repository-url>
   cd HarvestMCP
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Create environment file:**

   ```bash
   cp .env.example .env
   # OR create .env file manually (see Configuration section below)
   ```

4. **Build the TypeScript files:**

   ```bash
   npm run build
   ```

5. **Verify installation:**

   ```bash
   # Automated setup verification
   ./setup-check.sh

   # Manual tests
   npm test                # Test core functionality
   npm run test-ai         # Test AI features
   ```

### Configuration

Create a `.env` file in the project root:

```env
HARVEST_ACCOUNT_ID=your_harvest_account_id
HARVEST_ACCESS_TOKEN=your_harvest_access_token
OPENAI_API_KEY=mock
```

**Example with actual values:**

```env
HARVEST_ACCOUNT_ID=123456789
HARVEST_ACCESS_TOKEN=1234567.pt.ExampleTokenHere
OPENAI_API_KEY=sk-proj-your_openai_key_here
```

**Important Notes:**

- Set `OPENAI_API_KEY=mock` to use the built-in mock AI service (works without OpenAI)
- Provide a real OpenAI API key (e.g., `sk-proj-...`) to use GPT-powered natural language processing
- Replace the Harvest credentials with your actual account ID and access token

### System Architecture

This project provides **3 different interfaces** to the same underlying functionality:

1. **MCP Server**: Direct integration with Claude Desktop via Model Context Protocol
2. **HTTP API Server**: REST API for curl commands, custom applications, and integrations
3. **Web Frontend**: Browser-based chatbot interface for interactive use

```text
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Claude Desktop│    │   HTTP API      │    │   Web Frontend  │
│   (MCP Client)  │    │   (Express.js)  │    │   (HTML/JS)     │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          │                      │                      │
          ▼                      ▼                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                 Core MCP Server Logic                          │
│                 (TypeScript/Node.js)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐                   │
│  │ OpenAI Service  │    │ Harvest Client  │                   │
│  │ (Real/Mock AI)  │    │ (API Wrapper)   │                   │
│  └─────────────────┘    └─────────────────┘                   │
└─────────────────────────────────────────────────────────────────┘
          │                      │
          ▼                      ▼
┌─────────────────┐    ┌─────────────────┐
│   OpenAI API    │    │  Harvest API    │
│   (Optional)    │    │   (Required)    │
└─────────────────┘    └─────────────────┘
```

## Quick Start

### Option 1: HTTP API + Web Frontend (Recommended for Testing)

```bash
# 1. Start the HTTP API server
node api-server.mjs

# 2. Open web frontend in browser
open http://localhost:3000/index.html

# 3. Or test with curl
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which project did I spend the most time on last week?"}'
```

### Option 2: MCP Server (for Claude Desktop)

```bash
# 1. Build the project
npm run build

# 2. Add to Claude Desktop config (see Claude Desktop Integration section)

# 3. Start Claude Desktop and ask: "Show me my Harvest projects"
```

### Option 3: Terminal Power Users (Recommended)

For developers who live in the terminal, here's the fastest way to get conversational time tracking:

```bash
# 1. Start API server
node api-server.mjs

# 2. Quick setup (add to ~/.zshrc or ~/.bashrc)
alias harvest_log='function _harvest_log() { curl -s -X POST http://localhost:3000/log -H "Content-Type: application/json" -d "{\"description\":\"$1\"}" | jq "."; }; _harvest_log'
alias harvest_ask='function _harvest_ask() { curl -s -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\":\"$1\"}" | jq "."; }; _harvest_ask'

# 3. Use it naturally
harvest_log "Log 2 hours to AI POC for backend development today"
harvest_ask "How many hours did I work this week?"
```

For full conversation features (follow-up questions like "delete that entry"), see the **[TERMINAL_USAGE.md](./TERMINAL_USAGE.md)** guide or the **Terminal Conversation Workflow** section below.

### Option 4: Test Everything

```bash
# Test Harvest API connection
node test-mcp.mjs

# Test natural language processing
node test-natural-language.mjs

# Test AI time analysis
node test-time-question.mjs
```

## Quick Test

Test your setup before configuring Claude Desktop:

```bash
node test-mcp.mjs
```

This will verify your Harvest API credentials and test core functionality.

**Test Natural Language Processing:**

```bash
node test-natural-language.mjs
```

**Test AI Time Analysis:**

```bash
node test-time-question.mjs
```

This tests the AI-powered time analysis and answers questions like "Which project did I spend the most time on last week?"

## Usage

This system provides **3 different ways** to interact with your Harvest timesheet:

### 1. 🤖 MCP Server (Claude Desktop Integration)

1. **Build the project:**

   ```bash
   npm run build
   ```

2. **Start the server:**

   ```bash
   npm start
   ```

### 2. 🌐 HTTP API Server (curl commands, custom apps)

1. **Start the HTTP API server:**

   ```bash
   node api-server.mjs
   ```

   The server will start on `http://localhost:3000`

### 3. 💬 Web Frontend (Chatbot Interface)

1. **Start the HTTP API server:**

   ```bash
   node api-server.mjs
   ```

2. **Open the web interface:**

   Visit `http://localhost:3000/index.html` in your browser for a chatbot interface

### Claude Desktop Integration

**Important:** The included `claude_desktop_config.json` file contains placeholder values. For Claude Desktop integration to work, you need to update it with your real credentials.

#### Option 1: Update the included config file (Recommended)

1. Open `claude_desktop_config.json` in this project
2. Replace placeholder values with your actual credentials:
   ```json
   {
     "mcpServers": {
       "harvest": {
         "command": "node",
         "args": ["/absolute/path/to/your/HarvestMCP/dist/index.js"],
         "env": {
           "HARVEST_ACCOUNT_ID": "your_actual_account_id",
           "HARVEST_ACCESS_TOKEN": "your_actual_access_token",
           "OPENAI_API_KEY": "your_actual_openai_key"
         }
       }
     }
   }
   ```
3. Copy the contents to your Claude Desktop config file

#### Option 2: Direct Claude Desktop config

Add this configuration to your Claude Desktop config file:

**On macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "harvest": {
      "command": "node",
      "args": ["/path/to/your/HarvestMCP/dist/index.js"],
      "env": {
        "HARVEST_ACCOUNT_ID": "your_harvest_account_id",
        "HARVEST_ACCESS_TOKEN": "your_harvest_access_token",
        "OPENAI_API_KEY": "your_openai_api_key"
      }
    }
  }
}
```

**Notes:**

- Replace the path and credentials above with your actual values
- The project's `claude_desktop_config.json` is in `.gitignore` to prevent committing real credentials
- If you only use the HTTP API/Web Frontend, you don't need to configure this file

### Natural Language Examples

Once set up, you can use natural language commands in any interface:

#### 🤖 MCP Server (Claude Desktop)

- **"I worked 3 hours on AI POC backend development yesterday"** ✨ _AI-powered parsing_
- **"Spent 2.5 hours debugging authentication for Open Ended project"** ✨ _AI-powered parsing_
- **"4 hours of frontend work on Sales Agent POC today"** ✨ _AI-powered parsing_
- **"Show me my timesheet for today"**
- **"What projects am I assigned to?"**
- **"Which project did I spend the most time on last week?"** ✨ _AI-powered analysis_

#### 🌐 HTTP API (curl commands)

```bash
# Ask AI-powered questions
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which project did I spend the most time on last week?"}'

# Log time with natural language
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Worked 2 hours on AI development today"}'

# Get projects
curl http://localhost:3000/projects

# Get timesheet
curl "http://localhost:3000/timesheet?date=2025-08-27"
```

#### 💬 Web Frontend (Chatbot)

- Open `http://localhost:3000/index.html` in your browser
- Chat naturally: "Log 2 hours of backend work for AI POC"
- Ask questions: "How many hours did I work this week?"
- Get insights: "Which tasks are taking the most time?"

## 📚 Complete API Reference

### Available Endpoints

| Method | Endpoint     | Description                    | Example                                                                                                                    | Conversation Support         |
| ------ | ------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| GET    | `/health`    | Health check                   | `curl http://localhost:3000/health`                                                                                        | ❌                           |
| POST   | `/ask`       | Ask AI-powered time questions  | `curl -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d '{"question":"How many hours this week?"}'` | ✅ via `conversationHistory` |
| POST   | `/log`       | Log time with natural language | `curl -X POST http://localhost:3000/log -H "Content-Type: application/json" -d '{"description":"2 hours AI work"}'`        | ✅ via `conversationHistory` |
| GET    | `/projects`  | Get available projects         | `curl http://localhost:3000/projects`                                                                                      | ❌                           |
| GET    | `/timesheet` | Get timesheet entries          | `curl "http://localhost:3000/timesheet?date=2025-08-27"`                                                                   | ❌                           |

### 🚀 Comprehensive curl Commands Guide

> 💡 **For Terminal Power Users**: See **[TERMINAL_USAGE.md](./TERMINAL_USAGE.md)** for shell functions and aliases that make conversation features easy to use in your daily workflow!

#### 1. Health Check

```bash
curl http://localhost:3000/health
```

#### 2. 💬 Terminal Conversation Workflow (Recommended for CLI Users)

For developers who prefer terminal usage, here's a practical workflow to use conversation features with environment variables and shell functions:

##### Setup: Create Shell Functions for Easy Conversation Management

Add these functions to your `~/.zshrc` or `~/.bashrc`:

```bash
# Harvest MCP Conversation Helper Functions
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
    local current_history=$(cat $CONVERSATION_FILE)

    # Add new messages
    echo $current_history | jq --arg user "$user_msg" --arg assistant "$assistant_msg" --arg ts "$timestamp" '
        . + [
            {"role": "user", "content": $user, "timestamp": $ts},
            {"role": "assistant", "content": $assistant, "timestamp": $ts}
        ] | if length > 20 then .[-20:] else . end
    ' > $CONVERSATION_FILE
}

# Get conversation history
harvest_get_history() {
    cat $CONVERSATION_FILE | jq -c '.[-6:]'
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
    cat $CONVERSATION_FILE | jq -r '.[] | "\(.role | ascii_upcase): \(.content)"'
}

# Clear conversation
harvest_clear() {
    harvest_init
}
```

##### Usage Examples:

```bash
# 1. Start a new conversation
harvest_init

# 2. Log some time entries
harvest_log "Log 2 hours to Open Ended question for AI Development. Working on conversation features"
harvest_log "Log 1 hour to AI POC for research and analysis. Studying user requirements"

# 3. Use conversational references
harvest_log "delete that first entry"
harvest_ask "How many hours did I log today?"
harvest_ask "Which project was the research for?"

# 4. View conversation history
harvest_history

# 5. Clear conversation when done
harvest_clear
```

##### Alternative: Quick One-liner Commands

If you don't want to set up functions, use these direct commands:

```bash
# Initialize conversation file
echo '[]' > /tmp/harvest_conv.json

# Log with conversation (replace DESCRIPTION with your actual description)
CONV=$(cat /tmp/harvest_conv.json | jq -c '.[-6:]') && \
curl -s -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d "{\"description\":\"Log 1 hour to Open Ended question for AI Development. Testing CLI workflow\",\"conversationHistory\":$CONV}" | \
  tee >(jq -r '"Time logged: " + .entry.hours + "h on " + .entry.project + " (ID: " + (.entry.id | tostring) + ")"')

# Follow-up delete with conversation context
CONV=$(cat /tmp/harvest_conv.json | jq -c '.[-6:]') && \
curl -s -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d "{\"description\":\"delete that entry\",\"conversationHistory\":$CONV}" | jq '.'
```

##### Terminal Conversation Benefits:

- ✅ **Persistent Context**: Conversation saved in `/tmp/harvest_conversation.json`
- ✅ **Natural Language**: Use "delete that entry", "how many hours?", etc.
- ✅ **Shell Integration**: Functions integrate into your terminal workflow
- ✅ **History Tracking**: See full conversation with `harvest_history`
- ✅ **Easy Reset**: Start fresh conversation with `harvest_init`

#### 3. Ask AI-Powered Time Questions

```bash
# Basic question about time tracking
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which project did I spend the most time on last week?"}'

# Questions with different time ranges
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"How many hours did I work this week?"}'

curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"What did I work on yesterday?"}'

curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Show me my productivity this month"}'

curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which tasks took the most time last 7 days?"}'

# Question with specific date range
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"How many hours on AI development?", "date_range":"this week"}'
```

#### 3. Log Time with Natural Language

```bash
# Log time with natural language descriptions
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Worked 2 hours on AI development today"}'

curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Spent 3 hours yesterday on backend development for the POC project"}'

curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"4 hours of project management and scrum meetings this morning"}'

curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"2.5 hours debugging frontend issues on Friday"}'

curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"1 hour research and analysis for the new feature"}'

# Log with detailed descriptions
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Worked 2.5 hours on AI POC backend development yesterday, implementing new API endpoints and database integration"}'
```

#### 4. Conversational Context (New Feature!)

The system now maintains conversation history for natural follow-up interactions. Here's how to test it:

```bash
# Step 1: Log a time entry (this starts the conversation)
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Log 2 hours to Open Ended question for AI Development. Working on conversational chatbot"}'

# Step 2: Follow up with conversational context
# Note: In real usage, the frontend automatically manages conversationHistory
# For curl testing, you need to manually include the conversation history:

curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{
    "description": "delete that entry",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 2 hours to Open Ended question for AI Development. Working on conversational chatbot",
        "timestamp": "2025-08-27T10:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 2h on Open Ended Question - AI Development (2025-08-27). Notes: Working on conversational chatbot. Entry ID: 2736264335",
        "timestamp": "2025-08-27T10:00:01Z"
      }
    ]
  }'

# Step 3: Ask follow-up questions with context
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "How many hours was that?",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 2 hours to Open Ended question for AI Development",
        "timestamp": "2025-08-27T10:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 2h on Open Ended Question - AI Development",
        "timestamp": "2025-08-27T10:00:01Z"
      }
    ]
  }'

# Examples of conversational phrases that work:
# - "Delete that entry"
# - "Remove the last one"
# - "How many hours was that?"
# - "Which project was that for?"
# - "Show me more details about it"
```

#### 📝 Conversation Context Notes:

- **Automatic in Web UI**: The web frontend automatically manages conversation history
- **Manual in curl**: For curl testing, you need to manually include `conversationHistory` array
- **Fresh Start**: Conversation resets when page is refreshed (no database storage)
- **Memory Limit**: Keeps last 20 messages to prevent token overflow
- **Context Window**: Sends last 6 messages (3 exchanges) to AI for context

#### 5. Get Projects

```bash
# Get all available projects
curl http://localhost:3000/projects

# Pretty print with jq (if you have jq installed)
curl http://localhost:3000/projects | jq '.'
```

#### 5. Get Timesheet Data

```bash
# Get today's timesheet
curl http://localhost:3000/timesheet

# Get timesheet for specific date
curl "http://localhost:3000/timesheet?date=2025-08-27"

# Get timesheet for date range
curl "http://localhost:3000/timesheet?from_date=2025-08-20&to_date=2025-08-27"

# Get this week's timesheet
curl "http://localhost:3000/timesheet?from_date=2025-08-25&to_date=2025-08-27"

# Pretty print with jq
curl "http://localhost:3000/timesheet?date=2025-08-27" | jq '.'
```

#### 6. Advanced Output Processing

```bash
# Get clean answer only
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which project did I spend the most time on last week?"}' | jq -r '.answer'

# Get structured data
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Show me my time breakdown"}' | jq '.data'
```

#### 7. Error Handling Examples

```bash
# Missing question parameter
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{}'

# Missing description for logging
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{}'
```

#### 8. Web Frontend Access

```bash
# Open the chatbot frontend in your browser
open http://localhost:3000/index.html

# Or access HTML content directly
curl http://localhost:3000/index.html
```

### 📊 Response Format Examples

#### Ask Endpoint Response:

```json
{
  "question": "Which project did I spend the most time on last week?",
  "answer": "AI-generated analysis of your time data...",
  "data": {
    "dateRange": "2025-08-18 to 2025-08-24",
    "totalHours": 25.5,
    "totalEntries": 12,
    "topProjects": [{ "project": "AI POC", "hours": 15.5 }],
    "dailyBreakdown": { "2025-08-27": 8.0 }
  }
}
```

#### Log Endpoint Response:

```json
{
  "success": true,
  "message": "Time logged successfully!",
  "entry": {
    "id": 123456,
    "project": "AI POC",
    "task": "Development - Back-End",
    "hours": 2.0,
    "date": "2025-08-27",
    "notes": "AI development work"
  },
  "parsedData": {
    "project_name": "AI POC",
    "task_name": "AI development",
    "hours": 2.0,
    "notes": "AI development work"
  }
}
```

### 🔧 Terminal Productivity Aliases

Save time with these handy aliases and functions:

```bash
# Add to your ~/.zshrc or ~/.bashrc

# Daily status check
alias harvest-today='curl "http://localhost:3000/timesheet?date=$(date +%Y-%m-%d)" | jq ".totalHours"'

# Ask about last week
alias harvest-lastweek='curl -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\":\"How many hours did I work last week?\"}" | jq -r ".answer"'

# Quick time log function
function harvest-log() {
  curl -X POST http://localhost:3000/log -H "Content-Type: application/json" -d "{\"description\":\"$1\"}"
}

# Quick project list
alias harvest-projects='curl http://localhost:3000/projects | jq ".projects[].name"'

# Today's summary
alias harvest-summary='curl -X POST http://localhost:3000/ask -H "Content-Type: application/json" -d "{\"question\":\"Summarize my work today\"}" | jq -r ".answer"'
```

#### Using the aliases:

```bash
# Check today's hours
harvest-today

# Get last week's summary
harvest-lastweek

# Log time quickly
harvest-log "2 hours working on documentation and README updates"

# List all projects
harvest-projects

# Get today's work summary
harvest-summary
```

### 💬 Terminal Chatbot Simulation

You can simulate chatbot functionality entirely through the terminal:

```bash
# Interactive terminal session example:

# 1. Ask about your week
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"How productive was I this week?"}' | jq -r '.answer'

# 2. Log some work
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Just spent 1 hour updating documentation"}' | jq '.message'

# 3. Check what you worked on today
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"What did I work on today?"}' | jq -r '.answer'

# 4. Get insights
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Which project needs more attention this week?"}' | jq -r '.answer'
```

### Example Conversation

**You:** "Show me all my projects"

**Claude with Harvest MCP:** I'll get your available projects from Harvest.

_[Claude calls the list_projects tool]_

Here are your available projects:

**Open Ended Question** (ID: 44090301)
Client: Metaformers Inc
Code: MI_AI_SOW01
Status: ✅ Active

**AI POC** (ID: 44238226)
Client: HSI Workplace Compliance Solutions, Inc.
Code: HSI_AI_POC
Status: ✅ Active

**AI Sales Agent POC + Phase2A** (ID: 44409835)
Client: Blue Haven Pools
Code: BHP_SLS_AGT_POC
Status: ✅ Active

_[...and 6 more projects]_

---

**You:** "Log 3 hours to Open Ended Question for AI Development today with notes 'Built natural language timesheet interface'"

**Claude with Harvest MCP:** I'll log that time entry for you.

_[Claude calls the log_time tool with project_name="Open Ended Question", task_name="AI Development", hours=3, notes="Built natural language timesheet interface"]_

✅ Time logged successfully!

**Project:** Open Ended Question
**Task:** AI Development  
**Hours:** 3
**Date:** 2024-01-15
**Notes:** Built natural language timesheet interface
**Entry ID:** 3245789

---

**You:** "Show me my timesheet for today"

**Claude with Harvest MCP:** Let me get your timesheet for today.

_[Claude calls the get_timesheet tool]_

## Timesheet Summary

**Total Hours:** 8h
**Entries:** 3

**Open Ended Question** - AI Development
⏱️ 3h on 2024-01-15
📝 Built natural language timesheet interface
🆔 Entry ID: 3245789

**Open Ended Question** - Back-end Development
⏱️ 5h on 2024-01-15
📝 API integration and database updates
🆔 Entry ID: 3245790

## API Tools Reference

| Tool                | Description                                           | Required Parameters                           |
| ------------------- | ----------------------------------------------------- | --------------------------------------------- |
| `ask_time_question` | 🤖 **AI-Powered**: Ask questions about your time data | `question`                                    |
| `log_time_natural`  | 🤖 **AI-Powered**: Log time using natural language    | `description`                                 |
| `log_time`          | Record time entries with structured data              | `project_name`, `task_name`, `hours`, `notes` |
| `get_timesheet`     | View time entries                                     | `date` OR `from_date`+`to_date` (optional)    |
| `list_projects`     | List available projects                               | None                                          |
| `list_tasks`        | List tasks for a project                              | `project_name`                                |
| `delete_time_entry` | Delete a time entry                                   | `entry_id`                                    |
| `update_time_entry` | Update a time entry                                   | `entry_id` + optional `hours`, `notes`        |
| `get_user_profile`  | Get user information                                  | None                                          |
| `time_summary`      | Get time reports                                      | `from_date`, `to_date`, optional `group_by`   |

## What You'll Typically Have Access To

### ✅ Core Timesheet Endpoints (Usually Available)

- **Time Entries**: Create, read, update, delete your time entries

  - `GET /time_entries` - List time entries
  - `POST /time_entries` - Create new time entry
  - `PATCH /time_entries/{id}` - Update time entry
  - `DELETE /time_entries/{id}` - Delete time entry

- **Projects & Tasks**: View projects and tasks you're assigned to

  - `GET /users/me/project_assignments` - Your project assignments
  - `GET /projects` - List projects
  - `GET /tasks` - List tasks

- **User Information**: Your profile and settings
  - `GET /users/me` - Your user information
  - `GET /users` - List users (may be limited)

### 🔒 Restricted Endpoints (Admin/Manager Only)

- **Company Settings**: `GET /company`
- **User Management**: Creating/updating other users
- **Financial Reports**: Detailed reporting endpoints
- **Invoicing**: Creating and managing invoices
- **Client Management**: Adding/editing clients

### 📊 Role-Based Access

Your access level depends on your role:

- **User**: Basic timesheet operations, view assigned projects
- **Manager**: Additional project management, some reporting
- **Administrator**: Full access to all endpoints

## Common Timesheet Operations

### Create a Time Entry

```python
import requests

data = {
    "user_id": your_user_id,
    "project_id": project_id,
    "task_id": task_id,
    "spent_date": "2024-01-15",
    "hours": 2.5,
    "notes": "Working on feature implementation"
}

response = requests.post(
    "https://api.harvestapp.com/v2/time_entries",
    headers={
        "Harvest-Account-ID": "your_account_id",
        "Authorization": "Bearer your_access_token",
        "User-Agent": "Your App Name"
    },
    json=data
)
```

### Get Your Recent Time Entries

```python
response = requests.get(
    "https://api.harvestapp.com/v2/time_entries?user_id=your_user_id&from=2024-01-01&to=2024-01-31",
    headers={
        "Harvest-Account-ID": "your_account_id",
        "Authorization": "Bearer your_access_token",
        "User-Agent": "Your App Name"
    }
)
```

## API Rate Limits

- **100 requests per 15 seconds** per access token
- Use pagination for large datasets
- Cache project/task data to reduce API calls

## Files in This Repository

- `test_harvest_access.py` - Comprehensive endpoint access tester
- `timesheet_explorer.py` - Focused timesheet functionality explorer
- `config_template.py` - Configuration template for your credentials

## Next Steps

1. Run the scripts to discover your access level
2. Focus on the endpoints you have access to
3. Build your timesheet application using the available endpoints
4. Check the [official Harvest API documentation](https://help.getharvest.com/api-v2/) for detailed parameter information

## Troubleshooting

### Common Issues

#### 1. HTTP API Server Won't Start

```bash
# Check if port 3000 is already in use
lsof -i :3000

# Kill existing process if needed
kill -9 <PID>

# Or use a different port
PORT=3001 node api-server.mjs
```

#### 2. Harvest API Authentication Errors

- **401 Unauthorized**: Check your Account ID and Access Token in `.env`
- **403 Forbidden**: Your token doesn't have permission for that operation
- **429 Too Many Requests**: Rate limit hit, wait and retry

#### 3. OpenAI API Issues

- **Invalid API key**: Check your `OPENAI_API_KEY` in `.env`
- **Want to avoid OpenAI costs**: Set `OPENAI_API_KEY=mock` to use built-in mock service

#### 4. Claude Desktop Integration

- Make sure the path in `claude_desktop_config.json` points to your actual project location
- Restart Claude Desktop after config changes
- Check the MCP server logs for errors

#### 5. Build Issues

```bash
# Clean rebuild
rm -rf dist/ node_modules/
npm install
npm run build
```

## 🐛 Troubleshooting

### Common Setup Issues

#### 1. Missing Dependencies Error

```bash
# Error: Cannot find module '@modelcontextprotocol/sdk'
npm install

# Error: TypeScript compiler not found
npm install -g typescript
# OR use npx
npx tsc
```

#### 2. Environment Variables Not Loading

```bash
# Verify .env file exists and has correct format
cat .env

# Make sure no spaces around = signs
# ❌ HARVEST_ACCOUNT_ID = 123456
# ✅ HARVEST_ACCOUNT_ID=123456
```

#### 3. Permission Errors on macOS/Linux

```bash
# Fix node permissions if needed
sudo chown -R $(whoami) ~/.npm
sudo chown -R $(whoami) /usr/local/lib/node_modules
```

#### 4. TypeScript Compilation Errors

```bash
# Check TypeScript version
npx tsc --version

# Force clean rebuild
rm -rf dist/
npx tsc --build --force
```

### Runtime Issues

#### 1. Server Won't Start (Port Already in Use)

rm -rf dist/
npm run build

# Check for TypeScript errors

npx tsc --noEmit

````

#### 6. CORS Issues (Web Frontend)

- The API server includes CORS headers, but if you're still having issues:
- Make sure you're accessing via `http://localhost:3000` (not file://)
- Check browser console for specific CORS errors

### Debug Commands

```bash
# Test Harvest connection
curl http://localhost:3000/health

# Test with verbose output
curl -v -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"test"}'

# Check API server logs
# Look at the terminal where you ran `node api-server.mjs`
````

## Getting Help

### Documentation

- **[SYSTEM_FLOW.md](./SYSTEM_FLOW.md)** - Complete system architecture diagrams
- **[TERMINAL_USAGE.md](./TERMINAL_USAGE.md)** - Advanced terminal workflows
- **[CONVERSATION_CURL_EXAMPLES.md](./CONVERSATION_CURL_EXAMPLES.md)** - curl conversation examples

### Testing Your Setup

```bash
# Test Harvest API connection
npm test

# Test natural language features
npm run test-ai

# Test question answering
npm run test-question

# Test HTTP API endpoints
curl http://localhost:3000/health
```

### Performance Notes

- Harvest API: 100 requests per 15 seconds per account
- OpenAI API: Pay-per-use (set to "mock" to avoid costs)
- Memory usage: ~50MB for HTTP server + MCP server

### Common Use Cases

1. **Daily time tracking**: Log hours as you work
2. **Weekly reporting**: Ask "How many hours did I work this week?"
3. **Project analysis**: "Which project am I spending the most time on?"
4. **Time entry management**: "Delete today's entries", "Update that entry"

### Support

If you encounter issues:

1. Check the troubleshooting section above
2. Verify your `.env` configuration
3. Test with `npm test` command
4. Check server logs for detailed error messages

---

**Happy time tracking! 🕐✨**

- **401 Unauthorized**: Check your Account ID and Access Token
- **403 Forbidden**: You don't have permission for that endpoint
- **429 Too Many Requests**: You've hit the rate limit, wait and retry
- **OpenAI API errors**: Check your API key or use `OPENAI_API_KEY=mock`

## Resources

- [Harvest API v2 Documentation](https://help.getharvest.com/api-v2/)
- [Harvest API Introduction](https://help.getharvest.com/api-v2/introduction/)
- [Authentication Guide](https://help.getharvest.com/api-v2/authentication-api/)
- [Postman Collection](https://help.getharvest.com/api-v2/introduction/overview/postman-collection/)
