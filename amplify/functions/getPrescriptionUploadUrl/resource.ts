import { defineFunction } from '@aws-amplify/backend';

export const getPrescriptionUploadUrl = defineFunction({
    name: 'get-prescription-upload-url',
    entry: './handler.ts',
});
