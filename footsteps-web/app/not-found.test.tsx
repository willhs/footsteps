import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import NotFound from './not-found';

test('the not-found page is headed, inside the main landmark', () => {
  render(<NotFound />);
  expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Page not found' }));
});
