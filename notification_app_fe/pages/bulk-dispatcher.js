import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  TextField,
  MenuItem,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  Send as SendIcon,
  PlayArrow as PlayIcon,
  CheckCircle as SuccessIcon,
  Error as FailureIcon,
  Speed as SpeedIcon
} from '@mui/icons-material';
import io from 'socket.io-client';
import AppShell from '@/components/AppShell';
import { triggerBulkNotification } from '@/services/api';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

export default function BulkDispatcherPage() {
  const [type, setType] = useState('Placement');
  const [message, setMessage] = useState('Google is recruiting 2026 graduates! Register immediately on the placement portal.');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  // Progress states
  const [activeJob, setActiveJob] = useState(null);
  const [progress, setProgress] = useState(0);
  const [processed, setProcessed] = useState(0);
  const [failures, setFailures] = useState(0);
  const [jobStatus, setJobStatus] = useState('idle'); // idle, processing, completed
  const [elapsedTime, setElapsedTime] = useState(0);

  // Monitor elapsed time
  useEffect(() => {
    let timer;
    if (jobStatus === 'processing') {
      const start = Date.now();
      timer = setInterval(() => {
        setElapsedTime(Math.round((Date.now() - start) / 1000));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [jobStatus]);

  // Connect to Socket.io for live updates
  useEffect(() => {
    const socket = io(BACKEND_URL);

    socket.on('bulk-job-progress', (data) => {
      console.log("Bulk progress socket update:", data);
      if (activeJob && data.jobId === activeJob) {
        setProgress(data.progress);
        setProcessed(data.processed);
        setFailures(data.failures);
        setJobStatus(data.status);
        
        if (data.status === 'completed') {
          setSuccess(`Successfully completed bulk dispatch to ${data.total} students!`);
          setLoading(false);
        }
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [activeJob]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) {
      setError("Please write an announcement message.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);
    setProgress(0);
    setProcessed(0);
    setFailures(0);
    setElapsedTime(0);
    setJobStatus('processing');

    try {
      // Trigger bulk job
      const response = await triggerBulkNotification({ type, message });
      setActiveJob(response.jobId);
    } catch (err) {
      console.error(err);
      setError("Failed to initialize bulk dispatch task. Please verify that the database connection is active.");
      setJobStatus('idle');
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <Box sx={{ py: 4, minHeight: '100%' }}>
        <Container maxWidth="lg">
          
          {/* Header Title */}
          <Box sx={{ mb: 4 }}>
            <Typography variant="h4" fontWeight={800} gutterBottom letterSpacing="-1px">
              Bulk Dispatch Center
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Distribute campus announcements globally to all 50,000 student accounts.
            </Typography>
          </Box>

          <Grid container spacing={3.5}>
            {/* Input Form Card */}
            <Grid item xs={12} md={5}>
              <Card sx={{ borderRadius: 3 }}>
                <CardContent sx={{ p: 3.5 }}>
                  <Typography variant="h6" fontWeight={700} mb={3}>
                    Announce Parameters
                  </Typography>

                  {error && (
                    <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
                      {error}
                    </Alert>
                  )}

                  {success && (
                    <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
                      {success}
                    </Alert>
                  )}

                  <form onSubmit={handleSubmit}>
                    <TextField
                      select
                      fullWidth
                      label="Announcement Category"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      sx={{ mb: 3 }}
                      disabled={jobStatus === 'processing'}
                    >
                      <MenuItem value="Placement">Placement Drive</MenuItem>
                      <MenuItem value="Result">Exam / Lab Results</MenuItem>
                      <MenuItem value="Event">Campus Event / Announcement</MenuItem>
                    </TextField>

                    <TextField
                      fullWidth
                      multiline
                      rows={5}
                      label="Alert Message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      sx={{ mb: 3 }}
                      disabled={jobStatus === 'processing'}
                      placeholder="Write your announcement details here..."
                    />

                    <Button
                      fullWidth
                      type="submit"
                      variant="contained"
                      size="large"
                      color="primary"
                      startIcon={jobStatus === 'processing' ? <CircularProgress size={20} color="inherit" /> : <PlayIcon />}
                      disabled={jobStatus === 'processing' || !message.trim()}
                      sx={{ py: 1.5, fontSize: '1rem', borderRadius: 2 }}
                    >
                      {jobStatus === 'processing' ? 'Processing Dispatch...' : 'Broadcast to 50,000 Students'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </Grid>

            {/* Live Progress Monitoring Card */}
            <Grid item xs={12} md={7}>
              <Card sx={{ height: '100%', borderRadius: 3 }}>
                <CardContent sx={{ p: 3.5, display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Typography variant="h6" fontWeight={700} mb={3}>
                    Live Stream Monitor
                  </Typography>

                  {jobStatus === 'idle' ? (
                    <Box 
                      sx={{ 
                        flexGrow: 1, 
                        display: 'flex', 
                        flexDirection: 'column', 
                        justifyContent: 'center', 
                        alignItems: 'center', 
                        border: '1px dashed',
                        borderColor: 'divider',
                        borderRadius: 3,
                        py: 8,
                        px: 3,
                        textAlign: 'center'
                      }}
                    >
                      <SendIcon sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.5, mb: 2 }} />
                      <Typography variant="subtitle1" fontWeight={700} color="text.secondary" gutterBottom>
                        Dispenser Monitor Idle
                      </Typography>
                      <Typography variant="body2" color="text.secondary" maxWidth="sm">
                        Submit the form to kick off batch dispatch processes (500 mails &amp; bulk db records/chunk) and stream socket.io logs here.
                      </Typography>
                    </Box>
                  ) : (
                    <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                      
                      {/* Metric Splits */}
                      <Grid container spacing={2} sx={{ mb: 4 }}>
                        <Grid item xs={6} sm={4}>
                          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                            <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                              <SpeedIcon color="primary" />
                              <Typography variant="caption" fontWeight={700} color="text.secondary">Progress</Typography>
                            </Stack>
                            <Typography variant="h5" fontWeight={800}>{progress}%</Typography>
                          </Paper>
                        </Grid>
                        <Grid item xs={6} sm={4}>
                          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                            <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                              <SuccessIcon color="success" />
                              <Typography variant="caption" fontWeight={700} color="text.secondary">Dispatched</Typography>
                            </Stack>
                            <Typography variant="h5" fontWeight={800}>{(processed - failures).toLocaleString()}</Typography>
                          </Paper>
                        </Grid>
                        <Grid item xs={12} sm={4}>
                          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                            <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                              <FailureIcon color="error" />
                              <Typography variant="caption" fontWeight={700} color="text.secondary">Failed / Retried</Typography>
                            </Stack>
                            <Typography variant="h5" fontWeight={800}>{failures.toLocaleString()}</Typography>
                          </Paper>
                        </Grid>
                      </Grid>

                      {/* Main Linear Progress Bar */}
                      <Box sx={{ mb: 3 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2" fontWeight={700} color="text.secondary">
                            {jobStatus === 'completed' ? 'Processing Complete' : 'Chunking DB write and SMTP send...'}
                          </Typography>
                          <Typography variant="body2" fontWeight={700}>
                            {processed.toLocaleString()} / 50,000 students
                          </Typography>
                        </Box>
                        <LinearProgress 
                          variant="determinate" 
                          value={progress} 
                          sx={{ 
                            height: 12, 
                            borderRadius: 6,
                            bgcolor: 'rgba(99, 102, 241, 0.1)',
                            '& .MuiLinearProgress-bar': { borderRadius: 6 } 
                          }}
                        />
                      </Box>

                      {/* Job Parameters / Time details */}
                      <Paper elevation={0} sx={{ p: 2.5, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', borderRadius: 2, mt: 'auto' }}>
                        <Stack spacing={1.5}>
                          <Box display="flex" justifyContent="space-between">
                            <Typography variant="body2" color="text.secondary">Status:</Typography>
                            <Typography variant="body2" fontWeight={700} color={jobStatus === 'completed' ? 'success.main' : 'primary.main'}>
                              {jobStatus === 'completed' ? 'Success' : 'Processing batch chunks...'}
                            </Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between">
                            <Typography variant="body2" color="text.secondary">Elapsed Time:</Typography>
                            <Typography variant="body2" fontWeight={700}>{elapsedTime}s</Typography>
                          </Box>
                          <Box display="flex" justifyContent="space-between">
                            <Typography variant="body2" color="text.secondary">Average Speed:</Typography>
                            <Typography variant="body2" fontWeight={700}>
                              {elapsedTime > 0 ? Math.round(processed / elapsedTime) : 0} accounts / sec
                            </Typography>
                          </Box>
                        </Stack>
                      </Paper>

                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

        </Container>
      </Box>
    </AppShell>
  );
}
