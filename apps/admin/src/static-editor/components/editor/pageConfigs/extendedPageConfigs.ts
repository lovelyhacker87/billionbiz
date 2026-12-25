import { Clock, Calendar, CheckCircle2, Gift, Truck, KeyRound, MailCheck, Lock, FilePlus } from 'lucide-react';
import type { PageConfig, PageTabConfig } from './types';

const makeSystemTabs = (defaultTitle: string): PageTabConfig[] => [
  {
    id: 'content',
    label: 'Content',
    groups: [
      {
        id: 'main',
        label: 'Page Content',
        fields: [
          { key: 'pageTitle', label: 'Page Title', type: 'text', defaultValue: defaultTitle },
          { key: 'introduction', label: 'Subtitle / Message', type: 'textarea' },
        ],
      },
    ],
  },
  {
    id: 'style',
    label: 'Style',
    groups: [
      {
        id: 'surface',
        label: 'Appearance',
        fields: [
          { key: 'backgroundColor', label: 'Background Color', type: 'color', defaultValue: 'inherit' },
        ],
      },
    ],
  },
];

export const maintenanceConfig: PageConfig = {
  type: 'maintenance',
  name: 'Maintenance',
  category: 'system',
  icon: Clock,
  description: 'Temporary maintenance notice & visitor email capture.',
  path: '/maintenance',
  headerVariant: 'minimal',
  footerVariant: 'minimal',
  defaultSections: [],
  layouts: [
    { id: 'countdown', label: 'Countdown Focus' },
    { id: 'minimal', label: 'Minimal Notice' },
  ],
  getTabs: () => [
    {
      id: 'content',
      label: 'Content',
      groups: [
        {
          id: 'main',
          label: 'Notice Copy',
          fields: [
            { key: 'estimatedTime', label: 'Estimated Return Window', type: 'text', defaultValue: '2 Hours' },
            { key: 'notifyEmail', label: 'Enable Notify Me Email Box', type: 'toggle', defaultValue: true },
          ],
        },
      ],
    },
  ],
  defaultProps: { selectedLayout: 'countdown', estimatedTime: '2 Hours', notifyEmail: true },
};

export const bookingConfig: PageConfig = {
  type: 'booking',
  name: 'Booking',
  category: 'commerce',
  icon: Calendar,
  description: 'Appointment & consultation scheduling page.',
  path: '/booking',
  headerVariant: 'default',
  footerVariant: 'default',
  defaultSections: [],
  layouts: [
    { id: 'calendar-grid', label: 'Time Slot Grid' },
    { id: 'split', label: 'Service + Calendar' },
  ],
  getTabs: () => [
    {
      id: 'content',
      label: 'Booking',
      groups: [
        {
          id: 'slots',
          label: 'Session Settings',
          fields: [
            { key: 'slotDuration', label: 'Slot Duration (mins)', type: 'number', defaultValue: 30, min: 15, max: 180, step: 15 },
            { key: 'allowGuestBooking', label: 'Allow Guest Reservations', type: 'toggle', defaultValue: true },
          ],
        },
      ],
    },
  ],
  defaultProps: { selectedLayout: 'calendar-grid', slotDuration: 30, allowGuestBooking: true },
};

export const orderConfirmationConfig: PageConfig = {
  type: 'order-confirmation',
  name: 'Order Confirmation',
  category: 'commerce',
  icon: CheckCircle2,
  description: 'Order receipt & shipping confirmation summary.',
  path: '/order-confirmation',
  headerVariant: 'checkout',
  footerVariant: 'minimal',
  defaultSections: [],
  layouts: [{ id: 'receipt-detailed', label: 'Detailed Receipt' }, { id: 'compact', label: 'Compact Summary' }],
  getTabs: () => makeSystemTabs('Order Confirmed'),
  defaultProps: { selectedLayout: 'receipt-detailed', showDownloadPdf: true, showTrackButton: true },
};

export const thankYouConfig: PageConfig = {
  type: 'thank-you',
  name: 'Thank You',
  category: 'commerce',
  icon: Gift,
  description: 'Post-purchase thank you page with referral or next-order incentive.',
  path: '/thank-you',
  headerVariant: 'default',
  footerVariant: 'default',
  defaultSections: [],
  layouts: [{ id: 'celebration-banner', label: 'Celebration Card' }, { id: 'minimal', label: 'Simple Thank You' }],
  getTabs: () => [
    {
      id: 'content',
      label: 'Content',
      groups: [
        {
          id: 'offer',
          label: 'Post-Purchase Perks',
          fields: [
            { key: 'couponOffer', label: 'Next Order Coupon Code', type: 'text', defaultValue: 'THANKS10' },
            { key: 'showSocialShare', label: 'Show Social Share Buttons', type: 'toggle', defaultValue: true },
          ],
        },
      ],
    },
  ],
  defaultProps: { selectedLayout: 'celebration-banner', showSocialShare: true, couponOffer: 'THANKS10' },
};

export const orderTrackingConfig: PageConfig = {
  type: 'order-tracking',
  name: 'Order Tracking',
  category: 'commerce',
  icon: Truck,
  description: 'Live carrier shipment status lookup.',
  path: '/order-tracking',
  headerVariant: 'default',
  footerVariant: 'default',
  defaultSections: [],
  layouts: [{ id: 'timeline-live', label: 'Live Timeline' }, { id: 'compact', label: 'Compact Status' }],
  getTabs: () => makeSystemTabs('Track Your Order'),
  defaultProps: { selectedLayout: 'timeline-live', carrierAutoDetect: true, showSupportChat: true },
};

export const forgotPasswordConfig: PageConfig = {
  type: 'forgot-password',
  name: 'Forgot Password',
  category: 'customer',
  icon: KeyRound,
  description: 'Customer password reset request form.',
  path: '/forgot-password',
  headerVariant: 'minimal',
  footerVariant: 'minimal',
  defaultSections: [],
  layouts: [{ id: 'standard', label: 'Centered Card' }],
  getTabs: () => makeSystemTabs('Forgot Password'),
  defaultProps: { selectedLayout: 'standard' },
};

export const emailVerificationConfig: PageConfig = {
  type: 'email-verification',
  name: 'Email Verification',
  category: 'customer',
  icon: MailCheck,
  description: 'Customer email verification confirmation & resend link.',
  path: '/account/verify-email',
  headerVariant: 'minimal',
  footerVariant: 'minimal',
  defaultSections: [],
  layouts: [{ id: 'standard', label: 'Centered Card' }],
  getTabs: () => makeSystemTabs('Verify Email'),
  defaultProps: { selectedLayout: 'standard' },
};

export const resetPasswordConfig: PageConfig = {
  type: 'reset-password',
  name: 'Reset Password',
  category: 'customer',
  icon: Lock,
  description: 'Create new customer password screen.',
  path: '/reset-password',
  headerVariant: 'minimal',
  footerVariant: 'minimal',
  defaultSections: [],
  layouts: [{ id: 'standard', label: 'Centered Card' }],
  getTabs: () => makeSystemTabs('Create New Password'),
  defaultProps: { selectedLayout: 'standard' },
};

export const customPageConfig: PageConfig = {
  type: 'custom',
  name: 'Custom Page',
  category: 'storefront',
  icon: FilePlus,
  description: 'Flexible custom page supporting any combination of storefront sections.',
  path: '/custom',
  headerVariant: 'default',
  footerVariant: 'default',
  defaultSections: [],
  layouts: [
    { id: 'standard', label: 'Standard Container' },
    { id: 'wide', label: 'Wide Showcase' },
  ],
  getTabs: () => makeSystemTabs('Custom Page'),
  defaultProps: { selectedLayout: 'standard' },
};
