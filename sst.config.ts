/// <reference path="./.sst/platform/config.d.ts" />

// CI deploys the live site with the stage name "prod" (.github/workflows/ci.yml)
const isProductionStage = (stage?: string) =>
  stage === "prod" || stage === "production";

export default $config({
  app(input) {
    const isProduction = isProductionStage(input?.stage);
    return {
      name: "gcdr-website",
      // Keep the tables, buckets and user pool of the live site
      removal: isProduction ? "retain" : "remove",
      protect: isProduction,
      home: "aws",
      region: "ap-southeast-2",
    };
  },
  async run() {
    // SST runs app() and run() in different processes, so run() cannot read a
    // variable that app() set. $app.stage is the correct source here.
    // Only live site deployments will have PUBLIC_IS_PRODUCTION = "true"
    const isProduction = isProductionStage($app.stage);

    // CORS configuration
    // Using wildcard ["*"] because:
    // 1. Lambda Function URLs are unpredictable and change between deployments
    // 2. API is protected by Cognito JWT authentication tokens (not by origin)
    // 3. Makes development easier without needing to update CORS on each deploy
    // Security: The endpoint is protected by requiring valid Cognito access tokens in the Authorization header
    const allowedOrigins = ["*"];

    // The domains and certificate of the live sites. They must be set here:
    // a deployment removes settings that were made only in the CloudFront
    // console. The certificate exists already (CloudFront reads us-east-1). It
    // is for gcdr.org.au and *.gcdr.org.au. DNS is managed by hand in Route 53.
    // The lookup comes before all resources, so a deployment without a
    // certificate changes nothing.
    const liveCertificate = isProduction
      ? await aws.acm.getCertificate(
          {
            domain: "gcdr.org.au",
            statuses: ["ISSUED"],
            keyTypes: ["RSA_2048", "EC_prime256v1"],
            mostRecent: true,
          },
          {
            provider: new aws.Provider("CertificateRegion", {
              region: "us-east-1",
            }),
          },
        )
      : undefined;
    const liveDomain = (name: string, aliases: string[] = []) =>
      liveCertificate && {
        name,
        aliases,
        dns: false as const,
        cert: liveCertificate.arn,
      };

    // DynamoDB Tables
    const blogPostsTable = new sst.aws.Dynamo("BlogPosts", {
      fields: {
        id: "string",
      },
      primaryIndex: {
        hashKey: "id",
      },
      deletionProtection: isProduction,
    });

    const mediaAssetsTable = new sst.aws.Dynamo("MediaAssets", {
      fields: {
        id: "string",
      },
      primaryIndex: {
        hashKey: "id",
      },
      deletionProtection: isProduction,
    });

    // Members of both sites, their sessions and their activity
    // (src/lib/members). Dashboard users are in Cognito.
    const membersTable = new sst.aws.Dynamo("Members", {
      fields: {
        id: "string",
        list: "string",
        memberId: "string",
        sort: "string",
      },
      primaryIndex: { hashKey: "id" },
      // The names are the names of the first field (Index in store.ts)
      globalIndexes: {
        list: { hashKey: "list", rangeKey: "sort" },
        memberId: { hashKey: "memberId", rangeKey: "sort" },
      },
      ttl: "expiresAt",
      deletionProtection: isProduction,
    });

    // Sends the login emails. The member login is closed until it has a value.
    // The CI sets it from the GitHub secret RESEND_API_KEY.
    const resendApiKey = new sst.Secret("ResendApiKey", "not-set");

    // Amazon SES sends the login emails when Resend reaches its limit. Only the
    // production account may send, and gcdr.org.au is verified there by hand.
    // After a bounce or a complaint, SES sends no more to that address.
    const sesConfiguration = isProduction
      ? new aws.sesv2.ConfigurationSet("LoginEmails", {
          configurationSetName: "gcdr-login-emails",
          suppressionOptions: { suppressedReasons: ["BOUNCE", "COMPLAINT"] },
        })
      : undefined;
    const sesIdentity = $interpolate`arn:aws:ses:us-east-1:${aws.getCallerIdentityOutput({}).accountId}:identity/gcdr.org.au`;

    // RESEND_API_KEY and SES_CONFIGURATION_SET are for siteMailer() in
    // src/lib/members/mailer.ts
    const mailEnvironment = {
      RESEND_API_KEY: resendApiKey.value,
      ...(sesConfiguration && {
        SES_CONFIGURATION_SET: sesConfiguration.configurationSetName,
      }),
    };
    const mailPermissions = sesConfiguration
      ? [
          {
            actions: ["ses:SendEmail"],
            resources: [sesIdentity, sesConfiguration.arn],
          },
        ]
      : [];

    // The address in the emails. Not from the request, because a visitor can
    // change that.
    const englishSiteUrl = isProduction
      ? "https://gcdr.org.au"
      : "https://d17wii1rdlnqiw.cloudfront.net";
    const chineseSiteUrl = isProduction
      ? "https://cn.gcdr.org.au"
      : "https://d12xfd2qll35l.cloudfront.net";
    const adminLoginUrl = `${englishSiteUrl}/admin/login`;

    // S3 Buckets
    const blogStorage = new sst.aws.Bucket("BlogStorage", {
      public: false,
    });

    const mediaStorage = new sst.aws.Bucket("MediaStorage", {
      public: true,
    });

    const userPool = new sst.aws.CognitoUserPool("AdminUserPool", {
      usernames: ["email"],
      // Each admin needs an authenticator app. A user without one sets it up
      // at the next login. Lost phone: delete the user's software token
      // (aws cognito-idp admin-delete-software-token), and the setup starts again.
      mfa: "on",
      softwareToken: true,
      // An admin invites the other admins, so no self-registration.
      // SST permits self-registration by default, so it must be set here.
      transform: {
        userPool: (args, opts) => {
          args.adminCreateUserConfig = { allowAdminCreateUserOnly: true };
          // The rules of Cognito, but the initial password of an invitation
          // works for 1 day, not 7 (INVITATION_HOURS in src/lib/admins).
          args.passwordPolicy = {
            minimumLength: 8,
            requireLowercase: true,
            requireUppercase: true,
            requireNumbers: true,
            requireSymbols: true,
            temporaryPasswordValidityDays: 1,
          };
          args.schemas = [
            ...(Array.isArray(args.schemas) ? args.schemas : []),
            {
              name: "custom:role", // Must start with "custom:"
              attributeDataType: "String", // Options: String, Number, DateTime, Boolean
              developerOnlyAttribute: false, // Set true if only accessible via Admin APIs
              mutable: true, // Allow updates after signup
              required: false, // Not required during signup
              stringAttributeConstraints: {
                maxLength: "50", // Optional: Enforce length (1-2048 chars)
                minLength: "1",
              },
            },
          ];
        },
      },
    });

    // Only members of this group can use the dashboard and the admin API.
    // An invitation from the dashboard adds the user to it. Add the first admin
    // in the Cognito console. Name: ADMIN_GROUP in src/lib/admin-access.ts
    new aws.cognito.UserGroup("AdminGroup", {
      userPoolId: userPool.id,
      name: "admin",
      description: "Full access to the dashboard and the admin API",
    });

    // Create a client for the user pool
    // Note: If using an existing user pool, this will add a new client if one doesn't exist
    // If you have an existing client ID, you may need to handle it separately
    const userPoolClient = userPool.addClient("AdminClient", {
      transform: {
        client: {
          // Minutes between the password and the code. The default of 3 is too
          // short to install an authenticator app during the first login.
          authSessionValidity: 15,
        },
      },
    });

    // Single Lambda Function for all API endpoints
    const apiFn = new sst.aws.Function("AdminAPI", {
      handler: "src/functions/api/handler.handler",
      timeout: "60 seconds", // the import of members writes many items
      url: {
        cors: {
          // Security: Restrict CORS origins - use wildcard only in dev, specific domains in production
          allowOrigins: allowedOrigins.length > 0 ? allowedOrigins : ["*"], // Fallback to wildcard if no origins configured
          allowMethods: ["GET", "POST", "PUT", "DELETE"], // OPTIONS is handled automatically by Lambda Function URL
          allowHeaders: ["Content-Type", "Authorization"],
          allowCredentials: false,
          maxAge: "3600 seconds",
        },
      },
      environment: {
        BLOG_POSTS_TABLE: blogPostsTable.name,
        BLOG_STORAGE_BUCKET: blogStorage.name,
        MEDIA_ASSETS_TABLE: mediaAssetsTable.name,
        MEDIA_STORAGE_BUCKET: mediaStorage.name,
        MEMBERS_TABLE: membersTable.name,
        COGNITO_USER_POOL_ID: userPool.id,
        COGNITO_USER_POOL_CLIENT_ID: userPoolClient.id,
        ADMIN_LOGIN_URL: adminLoginUrl,
        ENGLISH_SITE_URL: englishSiteUrl,
        CHINESE_SITE_URL: chineseSiteUrl,
        ...mailEnvironment,
      },
      permissions: mailPermissions,
      // The link to userPool also permits the function to manage its users
      link: [
        blogPostsTable,
        blogStorage,
        mediaAssetsTable,
        mediaStorage,
        membersTable,
        userPool,
      ],
    });

    // Create Cognito Identity Pool for AWS credentials
    // This enables authenticated users to get temporary AWS credentials
    // Created after apiFn so we can restrict permissions to only the Admin API
    const identityPool = new sst.aws.CognitoIdentityPool("AdminIdentityPool", {
      userPools: [
        {
          userPool: userPool.id,
          client: userPoolClient.id,
        },
      ],
      permissions: {
        authenticated: [
          {
            actions: ["lambda:InvokeFunction"],
            // Security: Restrict to only the Admin API function (principle of least privilege)
            resources: [$interpolate`${apiFn.arn}`],
          },
        ],
      },
    });

    // The country of the visitor, only for the member API. In the policy of all
    // pages, CloudFront would save each page one time for each country.
    const memberApiPolicy = new aws.cloudfront.CachePolicy("MemberApiPolicy", {
      comment: "Member API: no cache, with the country of the visitor",
      defaultTtl: 0,
      minTtl: 0,
      maxTtl: 1, // With 0, CloudFront does not accept headers here
      parametersInCacheKeyAndForwardedToOrigin: {
        cookiesConfig: { cookieBehavior: "none" },
        headersConfig: {
          headerBehavior: "whitelist",
          headers: { items: ["CloudFront-Viewer-Country"] },
        },
        queryStringsConfig: { queryStringBehavior: "all" },
      },
    });

    // Settings that the English and Chinese sites share: API URL, Cognito
    // config and permissions
    const siteArgs = {
      transform: {
        cdn: (args) => {
          args.orderedCacheBehaviors = $util
            .output(args.defaultCacheBehavior)
            .apply((behavior) => [
              {
                ...behavior,
                pathPattern: "/api/member/*",
                cachePolicyId: memberApiPolicy.id,
              },
            ]);
        },
      },
      // Security headers for all pages and files
      edge: {
        // The address of the visitor, for the limits of the member login
        viewerRequest: {
          injection: `event.request.headers["x-visitor-ip"] = { value: event.viewer.ip };`,
        },
        viewerResponse: {
          injection: `
            var h = event.response.headers;
            h["strict-transport-security"] = { value: "max-age=31536000" };
            h["x-content-type-options"] = { value: "nosniff" };
            h["x-frame-options"] = { value: "SAMEORIGIN" };
            h["referrer-policy"] = { value: "strict-origin-when-cross-origin" };
            h["content-security-policy"] = { value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" };
          `,
        },
      },
      link: [apiFn, blogPostsTable, blogStorage, membersTable], // Link resources for blog access
      // Explicitly grant S3 permissions to the Astro server function
      // This ensures the SSR function can read blog content from S3
      permissions: [
        {
          actions: ["s3:GetObject", "s3:ListBucket"],
          resources: [
            $interpolate`${blogStorage.arn}`,
            $interpolate`${blogStorage.arn}/*`,
          ],
        },
        ...mailPermissions,
      ],
      // Force CloudFront invalidation for all paths including dynamic blog routes
      invalidation: {
        paths: "all",
        wait: true, // Wait for invalidation to complete
      },
      environment: {
        PUBLIC_API_BASE_URL: apiFn.url,
        PUBLIC_COGNITO_USER_POOL_ID: userPool.id,
        PUBLIC_COGNITO_USER_POOL_CLIENT_ID: userPoolClient.id,
        PUBLIC_COGNITO_IDENTITY_POOL_ID: identityPool.id,
        PUBLIC_AWS_REGION: "ap-southeast-2",
        BLOG_POSTS_TABLE: blogPostsTable.name,
        BLOG_STORAGE_BUCKET: blogStorage.name,
        MEMBERS_TABLE: membersTable.name,
        ADMIN_LOGIN_URL: adminLoginUrl,
        ...mailEnvironment,
        // Custom flag: Only production stage deployments should hide debug logs
        // All other stages (dev, staging, etc.) will show logs
        PUBLIC_IS_PRODUCTION: isProduction ? "true" : "false",
      },
    } satisfies sst.aws.AstroArgs;

    // The language switch on staging connects the two staging sites. The
    // addresses are fixed text, because each site needs the address of the
    // other one before it exists. Other stages use the links in src/i18n.
    const languageLink = (url: string) => ({
      ...siteArgs.environment,
      ...($app.stage === "sirius" && { PUBLIC_OTHER_SITE_URL: url }),
    });

    const astro = new sst.aws.Astro("GCDR", {
      ...siteArgs,
      environment: {
        ...languageLink("https://d12xfd2qll35l.cloudfront.net"),
        MEMBER_SITE_URL: englishSiteUrl,
      },
      path: "",
      domain: liveDomain("gcdr.org.au", ["www.gcdr.org.au"]),
      edge: {
        ...siteArgs.edge,
        // www.gcdr.org.au goes to the same page on gcdr.org.au. CloudFront
        // does not know all of modern JavaScript, so the code is simple.
        viewerRequest: {
          injection: `
            ${siteArgs.edge.viewerRequest.injection}
            if (event.request.headers.host.value === "www.gcdr.org.au") {
              var query = [];
              for (var key in event.request.querystring) {
                var item = event.request.querystring[key];
                (item.multiValue || [item]).forEach(function (entry) {
                  query.push(key + "=" + entry.value);
                });
              }
              return {
                statusCode: 301,
                statusDescription: "Moved Permanently",
                headers: {
                  location: { value: "https://gcdr.org.au" + event.request.uri + (query.length ? "?" + query.join("&") : "") },
                },
              };
            }
          `,
        },
      },
      dev: {
        command: "pnpm run dev",
        autostart: true,
        url: "http://localhost:4321",
      },
      buildCommand: "pnpm run build",
    });

    // The Chinese site: the same pages, built with PUBLIC_SITE_LOCALE=zh into
    // sites/zh/dist.
    const chineseSite = new sst.aws.Astro("GCDRChinese", {
      ...siteArgs,
      environment: {
        ...languageLink("https://d17wii1rdlnqiw.cloudfront.net"),
        MEMBER_SITE_URL: chineseSiteUrl,
      },
      path: "sites/zh",
      domain: liveDomain("cn.gcdr.org.au"),
      dev: {
        command: "pnpm run dev:zh",
        autostart: false,
        url: "http://localhost:4322",
      },
      buildCommand: "cd ../.. && pnpm run build:zh",
    });

    return {
      astro: astro.url,
      chineseSite: chineseSite.url,
      api: {
        baseUrl: apiFn.url,
      },
      cognito: {
        userPoolId: userPool.id,
        clientId: userPoolClient.id,
        identityPoolId: identityPool.id,
      },
    };
  },
});
