import { RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  AttributeType,
  BillingMode,
  ProjectionType,
  StreamViewType,
  Table,
} from 'aws-cdk-lib/aws-dynamodb';

export interface BookingTables {
  tenantsTable: Table;
  providersTable: Table;
  slotsTable: Table;
  appointmentsTable: Table;
}

export function createBookingTables(stack: Stack): BookingTables {
  const isProd = process.env.AWS_BRANCH === 'main';
  const removalPolicy = isProd ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY;

  const commonProps = {
    billingMode: BillingMode.PAY_PER_REQUEST,
    pointInTimeRecoverySpecification: {
      pointInTimeRecoveryEnabled: true,
    },
    removalPolicy,
  };

  // 1. Tenants Table — Multi-tenant clinic/business isolation boundary
  const tenantsTable = new Table(stack, 'TenantsTable', {
    ...commonProps,
    partitionKey: { name: 'tenantId', type: AttributeType.STRING },
  });

  // 2. Providers Table — Service providers & public discovery
  const providersTable = new Table(stack, 'ProvidersTable', {
    ...commonProps,
    partitionKey: { name: 'providerId', type: AttributeType.STRING },
  });

  // Sparse GSI: written ONLY when provider status === 'APPROVED'
  providersTable.addGlobalSecondaryIndex({
    indexName: 'GSI-Discovery',
    partitionKey: { name: 'gsiDiscPK', type: AttributeType.STRING }, // TYPE#DISTRICT
    sortKey: { name: 'gsiDiscSK', type: AttributeType.STRING },      // TOWN#providerId
    projectionType: ProjectionType.ALL,
  });

  providersTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByUser',
    partitionKey: { name: 'userId', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  providersTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByTenant',
    partitionKey: { name: 'tenantId', type: AttributeType.STRING },
    sortKey: { name: 'providerId', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  // Zero-scan lookup for daily slot-generator (APPROVED) & admin queue (PENDING_APPROVAL)
  providersTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByStatus',
    partitionKey: { name: 'status', type: AttributeType.STRING },
    sortKey: { name: 'providerId', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  // 3. AvailabilitySlots Table — Rules, exceptions & concrete slots (TTL auto-cleanup)
  const slotsTable = new Table(stack, 'AvailabilitySlotsTable', {
    ...commonProps,
    partitionKey: { name: 'pk', type: AttributeType.STRING }, // PROV#<providerId>
    sortKey: { name: 'sk', type: AttributeType.STRING },      // RULE#MON | EXC#YYYY-MM-DD | SLOT#ISO+05:30
    timeToLiveAttribute: 'ttl',
  });

  // 4. Appointments Table — Bookings, payment holds & DynamoDB Stream
  const appointmentsTable = new Table(stack, 'AppointmentsTable', {
    ...commonProps,
    partitionKey: { name: 'appointmentId', type: AttributeType.STRING },
    stream: StreamViewType.NEW_AND_OLD_IMAGES,
  });

  appointmentsTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByProvider',
    partitionKey: { name: 'providerId', type: AttributeType.STRING },
    sortKey: { name: 'startAt', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  appointmentsTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByOwner',
    partitionKey: { name: 'ownerId', type: AttributeType.STRING },
    sortKey: { name: 'startAt', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  appointmentsTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByPet',
    partitionKey: { name: 'petId', type: AttributeType.STRING },
    sortKey: { name: 'startAt', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  appointmentsTable.addGlobalSecondaryIndex({
    indexName: 'GSI-ByTenant',
    partitionKey: { name: 'tenantId', type: AttributeType.STRING },
    sortKey: { name: 'startAt', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  // Sparse GSI: written ONLY while status === 'AWAITING_PAYMENT'
  appointmentsTable.addGlobalSecondaryIndex({
    indexName: 'GSI-HoldExpiry',
    partitionKey: { name: 'holdStatus', type: AttributeType.STRING },
    sortKey: { name: 'holdExpiresAt', type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  });

  return {
    tenantsTable,
    providersTable,
    slotsTable,
    appointmentsTable,
  };
}