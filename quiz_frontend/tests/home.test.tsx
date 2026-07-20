import { render, screen } from '@testing-library/react';
import Home, { LoggedInHome } from '@/app/page';

describe('Home page', () => {
  it('renders the main app home without a personalized name', () => {
    render(<Home />);

    expect(screen.getByText('Ready to keep building?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue in Student Hub/i })).toBeInTheDocument();
    expect(screen.queryByText(/Demo User/i)).not.toBeInTheDocument();
  });

  it('shows quick actions inside LoggedInHome', () => {
    render(<LoggedInHome />);

    expect(screen.getByText('Go to Student Hub')).toBeInTheDocument();
    expect(screen.getByText('Create a New Project')).toBeInTheDocument();
  });
});
