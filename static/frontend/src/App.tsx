import type { WhoAmIResponse } from '@contracts/user/who-am-i';
import Heading from '@atlaskit/heading';
import { Box, Stack, Text } from '@atlaskit/primitives';
import Spinner from '@atlaskit/spinner';
import { invoke } from '@forge/bridge';
import { useEffect, useState } from 'react';

type State =
  | { status: 'loading' }
  | { status: 'ready'; user: WhoAmIResponse }
  | { status: 'error'; message: string };

/** Walking skeleton: calls the backend and shows who is signed in. */
export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    invoke<WhoAmIResponse>('whoAmI')
      // `invoke` types its result as a union that includes response metadata; our resolver returns the plain contract.
      .then((user) => setState({ status: 'ready', user: user as WhoAmIResponse }))
      .catch((error: unknown) =>
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Unknown error' }),
      );
  }, []);

  return (
    <Box padding="space.300">
      <Stack space="space.200">
        <Heading size="large">Bridge</Heading>
        {state.status === 'loading' && <Spinner label="Loading" />}
        {state.status === 'ready' && <Text>Signed in as {state.user.displayName}</Text>}
        {state.status === 'error' && <Text>Something went wrong: {state.message}</Text>}
      </Stack>
    </Box>
  );
}
