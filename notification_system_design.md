# Notification System Design

## Stage 1

### REST API Design

**Core Actions the Notification Platform Should Support:**

- `GET /api/notifications` — Fetch all notifications (with optional filters)
- `GET /api/notifications/:studentId` — Fetch notifications for a specific student
- `POST /api/notifications/send` — Send a notification to a specific student
- `POST /api/notifications/notify-all` — Broadcast a notification to all students
- `PATCH /api/notifications/:id/read` — Mark a notification as read
- `DELETE /api/notifications/:id` — Delete a notification

**REST API Endpoints with Request/Response/Headers:**

```
GET /api/notifications/:studentId
Headers:
  Authorization: Bearer <token>
  Content-Type: application/json

Response 200:
{
  "notifications": [
    {
      "id": "uuid",
      "studentId": "2300030246",
      "type": "Placement",
      "message": "TCS drive scheduled on May 5th",
      "timestamp": "2026-04-22T17:51:18Z",
      "isRead": false
    }
  ]
}
```

```
POST /api/notifications/send
Headers:
  Authorization: Bearer <token>
  Content-Type: application/json

Body:
{
  "studentId": "2300030246",
  "type": "Event",
  "message": "Annual Tech Fest on June 10th"
}

Response 201:
{
  "message": "Notification sent successfully",
  "notificationId": "uuid"
}
```

**JSON Schema — Notification Object:**

```json
{
  "id": "string (UUID)",
  "studentId": "string",
  "type": "enum: Event | Result | Placement",
  "message": "string",
  "timestamp": "string (ISO 8601)",
  "isRead": "boolean"
}
```

**Naming Conventions:**
- Use camelCase for JSON fields
- Use kebab-case for URL paths
- Use plural nouns for resource names (`/notifications`, not `/notification`)
- Use HTTP verbs correctly: GET (read), POST (create), PATCH (partial update), DELETE (remove)

**Real-time Notification Mechanism:** WebSocket (Socket.io) — chosen in Stage 1 for bi-directional real-time push capability.

---

## Stage 2

### Database Design

**Recommended DB:** PostgreSQL (better suited for complex queries and indexing at scale)

**Schema:**

```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id VARCHAR(20) NOT NULL,
  notification_type VARCHAR(10) NOT NULL CHECK (notification_type IN ('Event', 'Result', 'Placement')),
  message TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  is_read BOOLEAN DEFAULT FALSE
);
```

**Problems at Scale (50,000 students, 5,000,000 notifications):**
- Full table scans become extremely slow without indexes
- Fetching all unread notifications for a student would scan millions of rows
- Sorting by timestamp without an index causes filesort operations

**Recommended Indexes:**

```sql
-- Composite index for the most common query pattern
CREATE INDEX idx_student_read ON notifications(student_id, is_read);

-- Index on notification_type for filtered queries
CREATE INDEX idx_notification_type ON notifications(notification_type);

-- Index on timestamp for ordering
CREATE INDEX idx_timestamp ON notifications(timestamp DESC);
```

**NoSQL Alternative (MongoDB):**
- Store notifications as documents per student
- Pros: flexible schema, easy horizontal scaling
- Cons: weaker ACID guarantees, joins are harder

**SQL is preferred** here because structured data with clear relationships benefits from ACID compliance and complex filtering.

---

## Stage 3

### Query Optimization

**Original Slow Query:**

```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```

**Problems:**
- `SELECT *` fetches all columns unnecessarily
- No composite index on `(studentID, isRead)` — causes full table scan
- Sorting without index causes additional overhead

**Optimized Query:**

```sql
SELECT id, student_id, notification_type, message, timestamp
FROM notifications
WHERE student_id = '1042' AND is_read = FALSE
ORDER BY timestamp ASC;
```

**Add Composite Index:**

```sql
CREATE INDEX idx_student_unread ON notifications(student_id, is_read, timestamp ASC);
```

**Why not index every column?**
- Each index consumes disk space and slows down INSERT/UPDATE operations
- Indexing rarely-queried columns wastes resources
- Only index columns used in WHERE, ORDER BY, or JOIN clauses

**Query to find Placement notifications in last 7 days:**

```sql
SELECT id, student_id, message, timestamp
FROM notifications
WHERE notification_type = 'Placement'
  AND timestamp >= NOW() - INTERVAL '7 days';
```

This uses the `idx_notification_type` index and is efficient even at 5M rows.

---

## Stage 4

### Performance Improvements

**Problems:** DB gets overwhelmed when all 50,000 students load the page — every load fires a query, causing a thundering herd.

**Strategies:**

**1. Pagination (Best — Immediate Fix):**
- Fetch only N notifications per page instead of all at once
- Use `limit` and `page` query params

```
GET /api/notifications?studentId=1042&limit=20&page=1
```

```sql
SELECT * FROM notifications
WHERE student_id = '1042'
ORDER BY timestamp DESC
LIMIT 20 OFFSET 0;
```

Trade-off: Requires client to manage page state. Simple to implement.

**2. Redis Caching (High Impact):**
- Cache notification lists per student in Redis with a TTL of 60 seconds
- Avoids hitting the DB on every page load

```javascript
const cacheKey = `notifications:${studentId}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);

const data = await db.query(...);
await redis.setex(cacheKey, 60, JSON.stringify(data));
return data;
```

Trade-off: Slight staleness (up to 60s). Worth it for read-heavy workloads.

**3. Connection Pooling:**
- Use `pg-pool` (PostgreSQL) to reuse DB connections instead of creating new ones per request

Trade-off: Minimal. Always recommended.

**Chosen Strategy:** Pagination + Redis caching is the most balanced approach for this use case.

---

## Stage 5

### Bulk Notification System

**Pseudocode for `notify_all`:**

```javascript
async function notify_all(student_ids: array, message: string): Promise<void> {
  const BATCH_SIZE = 500;

  for (let i = 0; i < student_ids.length; i += BATCH_SIZE) {
    const batch = student_ids.slice(i, i + BATCH_SIZE);

    await Promise.allSettled(
      batch.map(async (student_id) => {
        try {
          // 1. Send Email
          await send_email(student_id, message);

          // 2. Save to DB
          await save_to_db(student_id, message);

          // 3. Push real-time notification via WebSocket
          push_to_app(student_id, message);
        } catch (err) {
          console.error(`Failed for student ${student_id}:`, err.message);
          // Optionally: push to retry queue
        }
      })
    );
  }
}
```

**Shortcomings of This Implementation:**
- `send_email` for 200 students failed silently midway — logs showed missing deliveries
- No retry mechanism for failed students
- No guarantee that DB save and email happen atomically
- If the server crashes mid-loop, there's no way to resume from where it stopped

**Revised Approach:**
- Use a job queue (e.g., BullMQ or Redis Queue) to process each student as an independent job
- Each job retries up to 3 times on failure
- Track delivery status per student in DB
- Use batching to avoid overwhelming email provider rate limits

```javascript
async function notify_all(student_ids, message) {
  const BATCH_SIZE = 500;
  for (let i = 0; i < student_ids.length; i += BATCH_SIZE) {
    const batch = student_ids.slice(i, i + BATCH_SIZE);
    for (const student_id of batch) {
      await notificationQueue.add('send', { student_id, message }, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 }
      });
    }
  }
}
```

---

## Stage 6

### Priority Inbox

**Approach:**

Fetch notifications from the external API and rank them using a weighted scoring formula:

```
priority_score = (type_weight * 0.6) + (recency_score * 0.4)
```

Where:
- `type_weight`: Placement = 3, Result = 2, Event = 1
- `recency_score`: `1 / (hours_since_notification + 1)` (newer = higher score)

**Implementation (JavaScript):**

```javascript
const TYPE_WEIGHT = { Placement: 3, Result: 2, Event: 1 };

function calculatePriority(notification) {
  const typeWeight = TYPE_WEIGHT[notification.Type] || 1;
  const hoursSince = (Date.now() - new Date(notification.Timestamp)) / 3600000;
  const recencyScore = 1 / (hoursSince + 1);
  return (typeWeight * 0.6) + (recencyScore * 0.4);
}

async function getTopNotifications(limit = 10) {
  const response = await fetch('http://4.224.186.213/evaluation-service/notifications', {
    headers: { Authorization: `Bearer ${TOKEN}` }
  });
  const { notifications } = await response.json();

  return notifications
    .map(n => ({ ...n, score: calculatePriority(n) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
```

**How to Maintain Top 10 as New Notifications Arrive:**
- Poll the API every 30 seconds (or use WebSocket push)
- On each update, re-run the scoring and sorting
- Replace the displayed list if rankings change
- Use a min-heap for O(log n) efficient top-N maintenance at scale

---

## Stage 7

### Frontend Design (React/Next.js + Material UI)

**Application Structure:**

```
/campus-notifications
  /frontend
    /pages
      index.js          — Dashboard (Priority Inbox + All Notifications)
      /notifications
        [id].js         — Notification detail page
    /components
      NotificationCard.js
      PriorityInbox.js
      FilterBar.js
      NotificationList.js
      LoadingSkeleton.js
    /services
      api.js            — All API calls with Bearer token
    /hooks
      useNotifications.js
```

**Key UI Features:**
- Priority notifications pinned at the top with a star/highlight badge
- Color-coded type chips: Blue = Event, Green = Result, Gold = Placement
- Unread notifications shown with bold text and a colored left border
- Filter bar with toggle buttons for Event / Result / Placement
- Pagination controls at the bottom
- Loading skeletons while data is being fetched
- Error snackbar for API failures
- Polling every 30 seconds for new notifications

**Material UI Components Used:**
- `Card`, `CardContent` — Notification cards
- `Chip` — Notification type badges
- `Tabs` / `ToggleButtonGroup` — Filter bar
- `Skeleton` — Loading state
- `Snackbar`, `Alert` — Error handling
- `Pagination` — Page controls
- `Badge` — Unread count indicator
- `AppBar`, `Drawer` — Navigation

**Responsiveness:**
- Mobile: Single column layout, collapsible filter drawer
- Desktop: Two-column layout with sidebar filters

**Real-time Updates:**
- Poll `GET /api/notifications` every 30 seconds
- New notifications trigger a toast: "3 new notifications received"
- Re-rank priority inbox on each poll
