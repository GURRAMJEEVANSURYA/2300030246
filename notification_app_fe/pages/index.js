import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Pagination,
  Alert,
  Stack,
  TextField,
  MenuItem,
  Button,
  Snackbar,
  Slide
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import io from 'socket.io-client';
import AppShell from '@/components/AppShell';
import StatsCards from '@/components/StatsCards';
import NotificationCard from '@/components/NotificationCard';
import NotificationSkeleton from '@/components/NotificationSkeleton';
import { fetchAllNotifications } from '@/services/api';

const PAGE_LIMIT = 6;
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

function TransitionUp(props) {
  return <Slide {...props} direction="up" />;
}

export default function DashboardPage() {
  const [page, setPage] = useState(1);
  const [filterType, setFilterType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 0 });
  const [stats, setStats] = useState({ total: 0, placements: 0, results: 0, events: 0, unread: 0 });
  
  // LocalStorage read state tracking
  const [readIds, setReadIds] = useState([]);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // 1. Load Read State from LocalStorage on mount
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

  // 2. Fetch Notifications from Express Backend
  const loadNotifications = useCallback(async (pageNum = page, type = filterType, showSkeleton = true) => {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      // Fetch paginated data
      const data = await fetchAllNotifications({ page: pageNum, limit: PAGE_LIMIT });
      
      let filtered = data.notifications;
      
      // Local filtering for quick category toggles (or query params)
      if (type && type !== 'All') {
        filtered = filtered.filter(n => n.type === type);
      }

      setNotifications(filtered);
      setPagination(data.pagination);

      // Fetch all to compute accurate stats
      const statsData = await fetchAllNotifications({ page: 1, limit: 1000 });
      const allNotifs = statsData.notifications;
      
      // Calculate category splits
      const splits = { total: allNotifs.length, placements: 0, results: 0, events: 0, unread: 0 };
      
      // Read state sync
      const savedReadIds = JSON.parse(localStorage.getItem('campus_notifications_read_ids') || '[]');
      
      allNotifs.forEach(n => {
        if (n.type === 'Placement') splits.placements++;
        else if (n.type === 'Result') splits.results++;
        else if (n.type === 'Event') splits.events++;
        
        if (!savedReadIds.includes(n.id)) {
          splits.unread++;
        }
      });
      
      setStats(splits);
    } catch (err) {
      console.error(err);
      setError("Failed to connect to the campus notifications microservice. Please check that the Node backend is active.");
    } finally {
      setLoading(false);
    }
  }, [page, filterType]);

  // Initial load
  useEffect(() => {
    loadNotifications(page, filterType, true);
  }, [page, filterType, loadNotifications]);

  // 3. Stage 7 Req 5: "Real-time updates (polling every 10 seconds)"
  useEffect(() => {
    const pollInterval = setInterval(() => {
      console.log("Polling for updates...");
      loadNotifications(page, filterType, false); // silent reload (no skeleton)
    }, 10000);
    
    return () => clearInterval(pollInterval);
  }, [page, filterType, loadNotifications]);

  // 4. Real-time WebSockets (Socket.io) for instant popups!
  useEffect(() => {
    const socket = io(BACKEND_URL);
    
    socket.on('connect', () => {
      console.log("WebSocket connected to backend.");
    });
    
    socket.on('notification-added', (newNotif) => {
      console.log("New real-time notification received:", newNotif);
      setToastMessage(`⚡ Instant Alert: ${newNotif.message.substring(0, 50)}...`);
      setToastOpen(true);
      // Reload inbox silently
      loadNotifications(page, filterType, false);
    });

    socket.on('bulk-job-progress', (progressData) => {
      if (progressData.status === 'completed') {
        setToastMessage(`🔔 Bulk Notification Blast Complete!`);
        setToastOpen(true);
        loadNotifications(page, filterType, false);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [page, filterType, loadNotifications]);

  // 5. Toggle read/unread state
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
    
    // Update stats unread count locally for instant UI response
    setStats(prev => {
      const readDiff = newReadState ? -1 : 1;
      return { ...prev, unread: Math.max(0, prev.unread + readDiff) };
    });
  };

  // Filter changes
  const handleFilterChange = (event) => {
    setFilterType(event.target.value);
    setPage(1);
  };

  // Keywords filter
  const filteredNotifications = useMemo(() => {
    if (!searchQuery.trim()) return notifications;
    const query = searchQuery.toLowerCase().trim();
    return notifications.filter(
      (n) =>
        n.message.toLowerCase().includes(query) ||
        n.type.toLowerCase().includes(query) ||
        n.studentId.toLowerCase().includes(query)
    );
  }, [notifications, searchQuery]);

  return (
    <AppShell unreadCount={stats.unread}>
      <Box sx={{ py: 4, minHeight: '100%' }}>
        <Container maxWidth="lg">
          
          {/* Header Title */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box>
              <Typography variant="h4" fontWeight={800} gutterBottom letterSpacing="-1px">
                Campus Dashboard
              </Typography>
              <Typography variant="body1" color="text.secondary">
                View instant and filtered academic, career, and scheduling notification streams.
              </Typography>
            </Box>
            
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => loadNotifications(page, filterType, true)}
              disabled={loading}
              sx={{ borderColor: 'divider', color: 'text.secondary' }}
            >
              Refresh
            </Button>
          </Box>

          {/* Stats Bar */}
          <StatsCards stats={stats} loading={loading} />

          {/* Filters & Search Toolbar */}
          <PaperCard sx={{ mb: 4, p: 2 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 12, sm: 6, md: 8 }}>
                <TextField
                  fullWidth
                  variant="outlined"
                  placeholder="Search by keywords, types, or student IDs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  size="small"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  label="Category Filter"
                  value={filterType}
                  onChange={handleFilterChange}
                  size="small"
                >
                  <MenuItem value="All">All Categories</MenuItem>
                  <MenuItem value="Placement">Placements Only</MenuItem>
                  <MenuItem value="Result">Results Only</MenuItem>
                  <MenuItem value="Event">Events Only</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </PaperCard>

          {/* Error display */}
          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          {/* Grid Layout of notifications */}
          {loading ? (
            <NotificationSkeleton count={PAGE_LIMIT} />
          ) : filteredNotifications.length === 0 ? (
            <Alert severity="info" sx={{ py: 3, borderRadius: 2 }}>
              {searchQuery ? 'No alerts matched your search query.' : 'There are no active notifications at this time.'}
            </Alert>
          ) : (
            <Grid container spacing={2.5}>
              {filteredNotifications.map((n, i) => (
                <Grid size={{ xs: 12, md: 6 }} key={n.id || i} className="animate-fade-in">
                  <NotificationCard
                    notification={n}
                    isRead={readIds.includes(n.id)}
                    onToggleRead={handleToggleRead}
                  />
                </Grid>
              ))}
            </Grid>
          )}

          {/* Pagination Controls */}
          {!loading && !searchQuery && pagination.totalPages > 1 && (
            <Stack alignItems="center" mt={5}>
              <Pagination
                count={pagination.totalPages}
                page={page}
                onChange={(_, val) => setPage(val)}
                color="primary"
                size="large"
                showFirstButton
                showLastButton
                sx={{ '& .MuiPaginationItem-root': { fontWeight: 700 } }}
              />
              <Typography variant="caption" color="text.secondary" mt={1.5} fontWeight={600}>
                Page {page} of {pagination.totalPages} (showing up to {PAGE_LIMIT} of {pagination.total} total)
              </Typography>
            </Stack>
          )}

        </Container>
      </Box>

      {/* Instant Toast Popup */}
      <Snackbar
        open={toastOpen}
        autoHideDuration={6000}
        onClose={() => setToastOpen(false)}
        message={toastMessage}
        TransitionComponent={TransitionUp}
        action={
          <Button color="secondary" size="small" onClick={() => loadNotifications(page, filterType, true)}>
            Update View
          </Button>
        }
        ContentProps={{
          sx: {
            bgcolor: 'background.paper',
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'
          }
        }}
      />
    </AppShell>
  );
}

// Minimal Paper Card helper to keep UI premium
function PaperCard({ children, sx = {} }) {
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        ...sx
      }}
    >
      {children}
    </Box>
  );
}
