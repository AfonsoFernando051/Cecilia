import { screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { CalendarPage } from './calendar-page';

it.each(['card', 'row'] as const)(
  'keeps the days of a retreat on one line, however large the text (DEM-176): %s',
  async (size) => {
    await renderApp(
      <CalendarPage
        size={size}
        date={{ month: 'jan', day: '19–21', weekday: 'ter–qui', year: '2027' }}
      />,
    );

    const day = screen.getByText('19–21', { includeHiddenElements: true });
    expect(day.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
  },
);
