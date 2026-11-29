import 'react-native-url-polyfill/auto';
import { desktopBuild } from './desktop';
import { backendOriginSchema, type AppConfiguration } from '@chatapp/contracts';

export function mobileEnvironment() {
  const allowLocalHttp =
    (__DEV__ || desktopBuild) &&
    process.env.EXPO_PUBLIC_ALLOW_LOCAL_HTTP === 'true';
  const schema = backendOriginSchema(allowLocalHttp);
  const origin = desktopBuild
    ? schema.refine(
        (value) =>
          (process.env.EXPO_PUBLIC_DESKTOP_API_ORIGINS ?? '')
            .split(',')
            .includes(value),
        'This desktop build does not allow that server.',
      )
    : schema;
  const configured = origin.safeParse(process.env.EXPO_PUBLIC_API_BASE_URL);
  if (!configured.success) {
    throw new Error(
      'Set EXPO_PUBLIC_API_BASE_URL to an origin allowed by this build.',
    );
  }
  const defaults: AppConfiguration = {
    apiBaseUrl: configured.data,
    appearance: 'system',
  };
  return { defaults, origin };
}
