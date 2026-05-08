import { Resource } from '../store';

// Notification service for push notifications
class NotificationService {
  private permission: NotificationPermission = 'default';
  private swRegistration: ServiceWorkerRegistration | null = null;

  async init(): Promise<boolean> {
    if (!('Notification' in window)) {
      return false;
    }

    if (!('serviceWorker' in navigator)) {
      return false;
    }

    try {
      this.permission = Notification.permission;
      this.swRegistration = await navigator.serviceWorker.ready;
      return true;
    } catch (error) {
      console.error('Error initializing notifications:', error);
      return false;
    }
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return 'denied';
    }

    try {
      this.permission = await Notification.requestPermission();
      return this.permission;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return 'denied';
    }
  }

  isPermissionGranted(): boolean {
    return this.permission === 'granted';
  }

  // Schedule a reminder notification for 7 days after resume
  async scheduleResumeReminder(resource: Resource, resumeDate: Date): Promise<boolean> {
    if (!this.isPermissionGranted()) {
      const permission = await this.requestPermission();
      if (permission !== 'granted') {
        return false;
      }
    }

    // Calculate reminder date (7 days after resume)
    const reminderDate = new Date(resumeDate);
    reminderDate.setDate(reminderDate.getDate() + 7);

    // Store the scheduled notification in localStorage
    const scheduledNotifications = this.getScheduledNotifications();
    scheduledNotifications[resource.id] = {
      resourceId: resource.id,
      resourceName: resource.name,
      resumeDate: resumeDate.toISOString(),
      reminderDate: reminderDate.toISOString(),
      notified: false
    };
    localStorage.setItem('scheduledNotifications', JSON.stringify(scheduledNotifications));

    // If the reminder date is in the future, schedule it
    const now = new Date();
    if (reminderDate > now) {
      const delay = reminderDate.getTime() - now.getTime();
      
      // Use setTimeout for the notification (will persist until page reload)
      setTimeout(() => {
        this.showReminderNotification(resource);
        this.markAsNotified(resource.id);
      }, delay);
    } else {
      // If reminder date is already past, show immediately
      this.showReminderNotification(resource);
      this.markAsNotified(resource.id);
    }

    return true;
  }

  // Show the actual notification
  private async showReminderNotification(resource: Resource): Promise<void> {
    if (!this.swRegistration) {
      // Fallback to regular notification
      new Notification(`Review: ${resource.name}`, {
        body: `It's been 7 days since you resumed ${resource.name}. Check if everything is working properly.`,
        icon: '/icon-192x192.png',
        badge: '/icon-72x72.png',
        tag: `resume-reminder-${resource.id}`,
        requireInteraction: true
      });
      return;
    }

    try {
      await this.swRegistration.showNotification(`Review: ${resource.name}`, {
        body: `It's been 7 days since you resumed ${resource.name}. Check if everything is working properly.`,
        icon: '/icon-192x192.png',
        badge: '/icon-72x72.png',
        tag: `resume-reminder-${resource.id}`,
        requireInteraction: true,
        data: {
          resourceId: resource.id,
          url: '/'
        }
      } as NotificationOptions);
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  // Get all scheduled notifications
  private getScheduledNotifications(): Record<string, ScheduledNotification> {
    try {
      const stored = localStorage.getItem('scheduledNotifications');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  // Mark a notification as sent
  private markAsNotified(resourceId: string): void {
    const scheduled = this.getScheduledNotifications();
    if (scheduled[resourceId]) {
      scheduled[resourceId].notified = true;
      localStorage.setItem('scheduledNotifications', JSON.stringify(scheduled));
    }
  }

  // Check and show any pending notifications (call on app load)
  checkPendingNotifications(resources: Resource[]): void {
    const scheduled = this.getScheduledNotifications();
    const now = new Date();

    Object.values(scheduled).forEach(notification => {
      if (notification.notified) return;

      const reminderDate = new Date(notification.reminderDate);
      if (reminderDate <= now) {
        // Find the resource
        const resource = resources.find(r => r.id === notification.resourceId);
        if (resource) {
          this.showReminderNotification(resource);
          this.markAsNotified(resource.id);
        }
      }
    });
  }

  // Cancel a scheduled notification (e.g., if resource is deleted)
  cancelNotification(resourceId: string): void {
    const scheduled = this.getScheduledNotifications();
    delete scheduled[resourceId];
    localStorage.setItem('scheduledNotifications', JSON.stringify(scheduled));
  }

  // Get notification status for a resource
  getNotificationStatus(resourceId: string): ScheduledNotification | null {
    const scheduled = this.getScheduledNotifications();
    return scheduled[resourceId] || null;
  }
}

interface ScheduledNotification {
  resourceId: string;
  resourceName: string;
  resumeDate: string;
  reminderDate: string;
  notified: boolean;
}

export const notificationService = new NotificationService();

// Initialize on app load
export async function initNotifications(): Promise<void> {
  await notificationService.init();
}
