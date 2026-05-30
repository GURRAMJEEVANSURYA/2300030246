import React from 'react';
import { Card, CardContent, Box, Skeleton, Grid } from '@mui/material';

export default function NotificationSkeleton({ count = 6 }) {
  return (
    <Grid container spacing={2}>
      {Array.from(new Array(count)).map((_, index) => (
        <Grid item xs={12} md={6} key={index}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Skeleton variant="rounded" width={80} height={24} sx={{ borderRadius: 1.5 }} />
                <Skeleton variant="text" width={100} height={20} />
              </Box>
              <Skeleton variant="text" width="100%" height={32} />
              <Skeleton variant="text" width="90%" height={32} sx={{ mb: 2 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Skeleton variant="circular" width={32} height={32} />
                <Skeleton variant="rounded" width={90} height={20} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
