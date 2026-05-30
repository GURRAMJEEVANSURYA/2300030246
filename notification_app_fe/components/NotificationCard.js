import React from 'react';
import { Box, Card, CardContent, Chip, Typography, IconButton, Tooltip, Divider } from '@mui/material';
import {
  FiberManualRecord as UnreadDotIcon,
  Drafts as ReadMailIcon,
  MarkEmailUnread as UnreadMailIcon,
  ArrowForwardIos as ArrowIcon
} from '@mui/icons-material';
import { useRouter } from 'next/router';

export default function NotificationCard({ notification = {}, isRead = false, onToggleRead }) {
  const router = useRouter();
  
  const { id, type, message, timestamp, studentId } = notification;

  // Colors & badges configuration based on category
  const getCategoryStyles = (catType) => {
    switch (catType) {
      case 'Placement':
        return { color: '#f59e0b', label: 'Placement', border: '5px solid #f59e0b', bg: 'rgba(245, 158, 11, 0.04)' };
      case 'Result':
        return { color: '#10b981', label: 'Result', border: '5px solid #10b981', bg: 'rgba(16, 185, 129, 0.04)' };
      case 'Event':
      default:
        return { color: '#3b82f6', label: 'Event', border: '5px solid #3b82f6', bg: 'rgba(59, 130, 246, 0.04)' };
    }
  };

  const styles = getCategoryStyles(type);

  const formatTimestamp = (dateStr) => {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      
      // Return beautiful readable string e.g. "May 30, 12:45 PM"
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const handleCardClick = () => {
    // 1. Mark as read first
    if (!isRead && onToggleRead) {
      onToggleRead(id, true);
    }
    // 2. Route to detail page
    router.push(`/notification/${id}?type=${type}&studentId=${studentId}&msg=${encodeURIComponent(message)}&time=${encodeURIComponent(timestamp)}`);
  };

  const handleToggleClick = (e) => {
    e.stopPropagation(); // Avoid triggering full card navigation
    if (onToggleRead) {
      onToggleRead(id, !isRead);
    }
  };

  return (
    <Card
      onClick={handleCardClick}
      sx={{
        cursor: 'pointer',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        borderLeft: !isRead ? styles.border : '1px solid',
        borderColor: isRead ? 'divider' : 'transparent',
        backgroundColor: !isRead ? styles.bg : 'background.paper',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 8px 16px -4px rgba(0,0,0,0.06)',
          borderColor: isRead ? 'primary.main' : 'transparent'
        },
      }}
    >
      <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', height: '100%', flexGrow: 1, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Chip
              label={styles.label}
              size="small"
              sx={{
                bgcolor: styles.bg,
                color: styles.color,
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px solid',
                borderColor: styles.color
              }}
            />
            <Typography variant="caption" color="text.secondary" fontWeight={500}>
              Rec: {studentId}
            </Typography>
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="caption" color="text.secondary">
              {formatTimestamp(timestamp)}
            </Typography>
            {!isRead && (
              <UnreadDotIcon sx={{ color: styles.color, fontSize: 10, ml: 1 }} />
            )}
          </Box>
        </Box>

        <Typography
          variant="body1"
          fontWeight={!isRead ? 700 : 500}
          color={isRead ? 'text.secondary' : 'text.primary'}
          sx={{
            flexGrow: 1,
            mb: 2,
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            minHeight: '4.8em' // consistent height
          }}
        >
          {message}
        </Typography>

        <Divider sx={{ my: 1.5, opacity: 0.4 }} />

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={isRead ? "Mark as unread" : "Mark as read"}>
              <IconButton 
                size="small" 
                onClick={handleToggleClick} 
                sx={{ 
                  color: isRead ? 'text.secondary' : 'primary.main',
                  bgcolor: isRead ? 'rgba(0,0,0,0.02)' : 'rgba(99, 102, 241, 0.05)',
                  '&:hover': { bgcolor: isRead ? 'rgba(0,0,0,0.05)' : 'rgba(99, 102, 241, 0.1)' }
                }}
              >
                {isRead ? <UnreadMailIcon fontSize="small" /> : <ReadMailIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', color: 'primary.main', gap: 0.5 }}>
            <Typography variant="caption" fontWeight={700}>View Details</Typography>
            <ArrowIcon sx={{ fontSize: 10 }} />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
