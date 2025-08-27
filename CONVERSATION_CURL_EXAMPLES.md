# Conversation Feature - curl Commands

## Quick Start Guide

### 1. Basic Usage (No Conversation Context)

```bash
# Log time entry
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Log 2 hours to Open Ended question for AI Development. Working on conversational features"}'

# Ask a question
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"How many hours did I log today?"}'
```

### 2. Conversational Context Usage

#### Step 1: Start a conversation

```bash
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Log 1 hour to Open Ended question for AI Development. Testing conversational features"}'
```

#### Step 2: Follow up with context (Delete example)

```bash
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{
    "description": "delete that entry",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 1 hour to Open Ended question for AI Development. Testing conversational features",
        "timestamp": "2025-08-27T15:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 1h on Open Ended Question - AI Development (2025-08-27). Notes: Testing conversational features. Entry ID: 123456",
        "timestamp": "2025-08-27T15:00:01Z"
      }
    ]
  }'
```

#### Step 3: Ask follow-up questions

```bash
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "How many hours was that?",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 1 hour to Open Ended question for AI Development",
        "timestamp": "2025-08-27T15:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 1h on Open Ended Question - AI Development",
        "timestamp": "2025-08-27T15:00:01Z"
      }
    ]
  }'
```

## Conversational Phrases That Work

### For Deleting Entries:

- "delete that entry"
- "remove the last one"
- "delete the AI Development work"
- "remove yesterday's entry"

### For Questions:

- "How many hours was that?"
- "Which project was that for?"
- "Show me more details about it"
- "What did I just log?"

### For References:

- "that project"
- "the last entry"
- "the one I just logged"
- "that work"

## Testing Complete Conversation Flow

```bash
# 1. Log an entry
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{"description":"Log 2 hours to Open Ended question for AI Development. Implementing conversation features"}'

# Expected response: {"success":true,"entry":{"id":123456,...}}

# 2. Ask about it (using conversation context)
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "Which project was that for?",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 2 hours to Open Ended question for AI Development. Implementing conversation features",
        "timestamp": "2025-08-27T15:30:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 2h on Open Ended Question - AI Development (2025-08-27). Notes: Implementing conversation features. Entry ID: 123456",
        "timestamp": "2025-08-27T15:30:01Z"
      }
    ]
  }'

# 3. Delete it (using conversation context)
curl -X POST http://localhost:3000/log \
  -H "Content-Type: application/json" \
  -d '{
    "description": "delete that entry",
    "conversationHistory": [
      {
        "role": "user",
        "content": "Log 2 hours to Open Ended question for AI Development. Implementing conversation features",
        "timestamp": "2025-08-27T15:30:00Z"
      },
      {
        "role": "assistant",
        "content": "Time logged successfully: 2h on Open Ended Question - AI Development (2025-08-27). Notes: Implementing conversation features. Entry ID: 123456",
        "timestamp": "2025-08-27T15:30:01Z"
      },
      {
        "role": "user",
        "content": "Which project was that for?",
        "timestamp": "2025-08-27T15:31:00Z"
      },
      {
        "role": "assistant",
        "content": "That was for the Open Ended Question project, specifically AI Development work.",
        "timestamp": "2025-08-27T15:31:01Z"
      }
    ]
  }'
```

## Important Notes

- **Web Frontend**: Use http://localhost:3000/index.html for automatic conversation management
- **Conversation Reset**: Refresh the page to start a new conversation
- **Memory Limit**: System keeps last 20 messages to prevent token overflow
- **Context Window**: Sends last 6 messages (3 exchanges) to AI for context
- **Real Entry IDs**: Replace example IDs (123456) with actual entry IDs from responses
- **Timestamps**: Use actual timestamps in ISO format

## Troubleshooting

If conversational context isn't working:

1. Check that you're including the `conversationHistory` array
2. Ensure timestamps are in ISO format
3. Verify entry IDs match actual logged entries
4. Use the web frontend for easier testing
5. Check server logs for OpenAI processing details
