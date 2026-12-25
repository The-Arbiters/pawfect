import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  CognitoIdentityProviderClient,
  AdminAddUserToGroupCommand,
} from '@aws-sdk/client-cognito-identity-provider';

const cognitoClient = new CognitoIdentityProviderClient({});

export const handler: PostConfirmationTriggerHandler = async (event) => {
  if (event.triggerSource === 'PostConfirmation_ConfirmSignUp') {
    try {
      await cognitoClient.send(
        new AdminAddUserToGroupCommand({
          UserPoolId: event.userPoolId,
          Username: event.userName,
          GroupName: 'PET_OWNER',
        }),
      );
    } catch (err) {
      console.error('post-confirmation: group assignment failed', {
        userPoolId: event.userPoolId,
        sub: event.request.userAttributes?.sub,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
      throw err;
    }
  }

  return event;
};