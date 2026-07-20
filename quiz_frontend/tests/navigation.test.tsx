import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { Navigation } from '@/components/Navigation';

const mockUseNotifications = vi.fn(() => ({
  notifications: [],
  unreadCount: 0,
  markNotificationAsRead: vi.fn(),
  markAllNotificationsAsRead: vi.fn(),
}));

vi.mock('@/contexts/NotificationsContext', () => ({
  useNotifications: () => mockUseNotifications(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('Navigation', () => {
  it('shows main app links without user identity chrome', () => {
    render(<Navigation />);

    expect(screen.getByRole('link', { name: /Home/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Student Hub/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Courses/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Results/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Learning/i })).toBeInTheDocument();
    expect(screen.queryByText(/Demo User/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Profile/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Upgrade to Pro/i })).not.toBeInTheDocument();
  });
});
