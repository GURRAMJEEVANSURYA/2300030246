import React from 'react';
import { useRouter } from 'next/router';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Chip,
  Button,
  Divider,
  Stack,
  Grid
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  DateRange as TimeIcon,
  Fingerprint as IdIcon,
  Person as StudentIcon
} from '@mui/icons-material';
import AppShell from '@/components/AppShell';

export default function NotificationDetailPage() {
  const router = useRouter();
  const { id, type, studentId, msg, time } = router.query;

  // Formatting styles based on type
  const getCategoryStyles = (catType) => {
    switch (catType) {
      case 'Placement':
        return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.05)', label: 'Placement Alert' };
      case 'Result':
        return { color: '#10b981', bg: 'rgba(16, 185, 129, 0.05)', label: 'Result Announcement' };
      case 'Event':
      default:
        return { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.05)', label: 'General Event' };
    }
  };

  const styles = getCategoryStyles(type || 'Event');

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return 'Loading date...';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <AppShell>
      <Box sx={{ py: 6, minHeight: '100%' }}>
        <Container maxWidth="md">
          {/* Back Button */}
          <Button
            startIcon={<BackIcon />}
            onClick={() => router.back()}
            sx={{ mb: 4, color: 'text.secondary', fontWeight: 700 }}
          >
            Back to Inbox
          </Button>

          {/* Core Detail Card */}
          <Card sx={{ borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: 4.5 }}>
              
              {/* Top Meta Details */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
                <Chip
                  label={styles.label}
                  sx={{
                    bgcolor: styles.bg,
                    color: styles.color,
                    fontWeight: 800,
                    borderRadius: '8px',
                    border: '1px solid',
                    borderColor: styles.color,
                    px: 1,
                    py: 2
                  }}
                />
                
                <Stack direction="row" spacing={1} alignItems="center" color="text.secondary">
                  <TimeIcon sx={{ fontSize: 18 }} />
                  <Typography variant="body2" fontWeight={500}>
                    {formatTimestamp(time)}
                  </Typography>
                </Stack>
              </Box>

              <Divider sx={{ mb: 4, opacity: 0.5 }} />

              {/* Notification Message */}
              <Typography 
                variant="h5" 
                fontWeight={600} 
                lineHeight={1.6} 
                sx={{ mb: 4, color: 'text.primary' }}
              >
                {msg || "Fetching message body..."}
              </Typography>

              <Divider sx={{ mb: 4, opacity: 0.5 }} />

              {/* Bottom Metadata grid */}
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <AvatarIcon bg={styles.bg} color={styles.color}>
                      <IdIcon />
                    </AvatarIcon>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block" fontWeight={700}>
                        NOTIFICATION ID
                      </Typography>
                      <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-all' }}>
                        {id || "Loading..."}
                      </Typography>
                    </Box>
                  </Stack>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <AvatarIcon bg={styles.bg} color={styles.color}>
                      <StudentIcon />
                    </AvatarIcon>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block" fontWeight={700}>
                        RECIPIENT ACCOUNT
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {studentId || "Loading..."}
                      </Typography>
                    </Box>
                  </Stack>
                </Grid>
              </Grid>

            </CardContent>
          </Card>
        </Container>
      </Box>
    </AppShell>
  );
}

// Visual avatar helper
function AvatarIcon({ children, bg, color }) {
  return (
    <Box
      sx={{
        width: 44,
        height: 44,
        borderRadius: 2,
        bgcolor: bg,
        color: color,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        border: '1px solid',
        borderColor: color
      }}
    >
      {children}
    </Box>
  );
}
