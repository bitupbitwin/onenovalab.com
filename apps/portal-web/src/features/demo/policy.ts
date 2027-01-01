// Use the same explicit allow-list in the bundler and the application.
export function demoAllowed(flag: string | undefined, siteEnvironment: string | undefined): boolean {
  return flag === 'true' && (siteEnvironment === 'development' || siteEnvironment === 'staging');
}
