import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Alert,
  Button,
  Chip,
  Paper,
  Stack,
} from '@mui/material';
import {
  Star as StarIcon,
  Refresh as RefreshIcon,
  EmojiEvents as TrophyIcon
} from '@mui/icons-material';
import AppShell from '@/components/AppShell';
import NotificationCard from '@/components/NotificationCard';
import NotificationSkeleton from '@/components/NotificationSkeleton';
import { fetchPriorityInbox } from '@/services/api';

export default function PriorityPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [totalFetched, setTotalFetched] = useState(0);
  
  // Local storage read tracker
  const [readIds, setReadIds] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // 1. Load read list from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('campus_notifications_read_ids');
    if (saved) {
      try {
        setReadIds(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // 2. Fetch from priority service
  const loadPriority = useCallback(async (showSkeleton = true) => {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const data = await fetchPriorityInbox();
      
      if (data.error) {
        console.warn("External API call failed, fell back to mock priority");
      }
      
      setNotifications(data.notifications || []);
      setTotalFetched(data.totalFetched || 0);

      // Recalculate unread count for badge
      const savedReadIds = JSON.parse(localStorage.getItem('campus_notifications_read_ids') || '[]');
      const unread = (data.notifications || []).filter(n => !savedReadIds.includes(n.id)).length;
      setUnreadCount(unread);
    } catch (err) {
      console.error(err);
      setError("Unable to retrieve priority notifications from the microservice. Please verify that the backend is active.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Mount fetch
  useEffect(() => {
    loadPriority(true);
  }, [loadPriority]);

  // Real-time automatic re-ranking polling every 10 seconds!
  useEffect(() => {
    const interval = setInterval(() => {
      console.log("Re-ranking priority inbox...");
      loadPriority(false); // reload silently
    }, 10000);
    return () => clearInterval(interval);
  }, [loadPriority]);

  // Handle Toggle Read
  const handleToggleRead = (id, newReadState) => {
    let updated = [...readIds];
    if (newReadState) {
      if (!updated.includes(id)) {
        updated.push(id);
      }
    } else {
      updated = updated.filter(item => item !== id);
    }
    
    setReadIds(updated);
    localStorage.setItem('campus_notifications_read_ids', JSON.stringify(updated));

    // Instant count decrease for badge
    const newUnread = notifications.filter(n => !updated.includes(n.id)).length;
    setUnreadCount(newUnread);
  };

  return (
    <AppShell unreadCount={unreadCount}>
      <Box sx={{ py: 4, minHeight: '100%' }}>
        <Container maxWidth="lg">
          
          {/* Header Title */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
            <Box>
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                <TrophyIcon sx={{ color: '#f59e0b', fontSize: 32 }} />
                <Typography variant="h4" fontWeight={800} letterSpacing="-1px">
                  Priority Inbox
                </Typography>
              </Stack>
              <Typography variant="body1" color="text.secondary">
                Top 10 pinned notifications compiled by priority weights (Placement &gt; Result &gt; Event) + recency decay.
              </Typography>
            </Box>
            
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => loadPriority(true)}
              disabled={loading}
              sx={{ borderColor: 'divider', color: 'text.secondary' }}
            >
              Re-Rank Now
            </Button>
          </Box>

          {/* Explanation Alert */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              mb: 4,
              border: '1px dashed #6366f1',
              borderRadius: 3,
              background: 'linear-gradient(90deg, rgba(99, 102, 241, 0.03) 0%, rgba(99, 102, 241, 0.01) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              flexWrap: 'wrap'
            }}
          >
            <Box>
              <Typography variant="subtitle2" fontWeight={700} color="primary.main" gutterBottom>
                Smart Sorting Algorithmic Criteria
              </Typography>
              <Typography variant="body2" color="text.secondary">
                We calculate a priority score dynamically: <code>Score = Weight (Placement: 30, Result: 20, Event: 10) + Recency (1.0 decays over hours elapsed)</code>. 
                This keeps urgent placement drives at the top, followed by grade results and general campus announcements.
              </Typography>
            </Box>
            <Chip 
              icon={<StarIcon style={{ color: '#f59e0b' }} />} 
              label={`Analyzed ${totalFetched} External Items`} 
              fontWeight={700}
              variant="outlined"
              sx={{ borderColor: '#6366f1', color: 'text.primary', borderRadius: '8px' }}
            />
          </Paper>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          {/* Grid Layout of Ranked Items */}
          {loading ? (
            <NotificationSkeleton count={4} />
          ) : notifications.length === 0 ? (
            <Alert severity="info" sx={{ py: 3, borderRadius: 2 }}>
              No active priority notifications fetched from the external registry.
            </Alert>
          ) : (
            <Grid container spacing={2.5}>
              {notifications.map((n, i) => (
                <Grid key={n.id || i} size={{ xs: 12, md: 6 }} className="animate-fade-in">
                  <Box sx={{ position: 'relative' }}>
                    {/* Rank Badge Badge */}
                    <Box
                      sx={{
                        position: 'absolute',
                        top: -12,
                        left: 20,
                        zIndex: 10,
                        bgcolor: i === 0 ? '#ef4444' : i === 1 ? '#f59e0b' : i === 2 ? '#3b82f6' : 'divider',
                        color: i < 3 ? '#ffffff' : 'text.secondary',
                        px: 1.5,
                        py: 0.25,
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        border: '1px solid',
                        borderColor: i < 3 ? 'transparent' : 'divider'
                      }}
                    >
                      RANK #{i + 1}
                    </Box>
                    <NotificationCard
                      notification={n}
                      isRead={readIds.includes(n.id)}
                      onToggleRead={handleToggleRead}
                    />
                  </Box>
                </Grid>
              ))}
            </Grid>
          )}

        </Container>
      </Box>
    </AppShell>
  );
}
