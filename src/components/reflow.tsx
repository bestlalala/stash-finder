import { createContext, useContext, type ComponentProps } from 'react';
import Animated from 'react-native-reanimated';

/**
 * 목록 내용이 바뀌었다는 신호. 값이 바뀌면 Reflow들이 모두 다시 그려져요.
 * 화면에서 records·wanted처럼 내용을 정하는 값들로 만들어 넘겨요.
 */
export const ReflowSignal = createContext<unknown>(null);

/**
 * layout(자리 이동) 애니메이션을 다는 Animated.View.
 *
 * 웹의 Reanimated는 뷰가 "자기 자신이 다시 그려질 때"만 그리기 전후 위치를 재서 미끄러지게 해요.
 * React Compiler가 바뀐 게 없는 형제 뷰는 다시 그리지 않으니, 위의 카드가 사라져도 밑의 뷰는
 * 애니메이션 없이 툭 올라와요. 그래서 ReflowSignal을 읽어 내용이 바뀔 때마다 같이 다시 그려지게 해요.
 * 네이티브는 이것 없이도 움직이지만, 다시 그려도 손해가 없어서 플랫폼 구분은 하지 않아요.
 */
export function Reflow(props: ComponentProps<typeof Animated.View>) {
  useContext(ReflowSignal);
  return <Animated.View {...props} />;
}
