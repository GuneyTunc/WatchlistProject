import { fireEvent, render, screen } from '@testing-library/react-native';
import { RatingStars } from '../src/components/RatingStars';

jest.mock('@expo/vector-icons', () => {
  const { Text } = jest.requireActual('react-native');
  return { Ionicons: ({ name }: { name: string }) => <Text>{name}</Text> };
});

describe('RatingStars', () => {
  it('renders half stars', async () => {
    await render(<RatingStars value={3.5} />);
    expect(screen.getAllByText('star')).toHaveLength(3);
    expect(screen.getAllByText('star-half')).toHaveLength(1);
    expect(screen.getAllByText('star-outline')).toHaveLength(1);
  });

  it('adjusts by half steps through accessibility actions', async () => {
    const onChange = jest.fn();
    await render(<RatingStars value={4} onChange={onChange} />);
    const el = screen.getByLabelText('4 / 5');
    await fireEvent(el, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenLastCalledWith(4.5);
    await fireEvent(el, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenLastCalledWith(3.5);
  });

  it('clears when decrementing below half a star', async () => {
    const onChange = jest.fn();
    await render(<RatingStars value={0.5} onChange={onChange} />);
    await fireEvent(screen.getByLabelText('0.5 / 5'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
