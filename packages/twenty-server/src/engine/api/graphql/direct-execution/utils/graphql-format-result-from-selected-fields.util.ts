import { pascalCase } from 'twenty-shared/utils';

import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { isMorphOrRelationFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-morph-or-relation-flat-field-metadata.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

type GraphQLFormatContext = {
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<FlatFieldMetadata>;
  objectIdByNameSingular: Record<string, string>;
};

type StructuralHint = 'connection' | 'edge' | 'node' | 'pageInfo';

const deriveTypeName = (
  objectNameSingular: string,
  hint: StructuralHint,
): string => {
  const pascal = pascalCase(objectNameSingular);

  switch (hint) {
    case 'connection':
      return `${pascal}Connection`;
    case 'edge':
      return `${pascal}Edge`;
    case 'node':
      return pascal;
    case 'pageInfo':
      return 'PageInfo';
  }
};

const inferStructuralHint = (
  selectedFields: Record<string, object>,
): StructuralHint => {
  if ('edges' in selectedFields) {
    return 'connection';
  }

  if ('node' in selectedFields) {
    return 'edge';
  }

  return 'node';
};

const STRUCTURAL_KEYS_TO_HINT: Record<string, StructuralHint> = {
  edges: 'edge',
  node: 'node',
  pageInfo: 'pageInfo',
};

const findRelationTargetObjectName = (
  objectNameSingular: string,
  fieldName: string,
  context: GraphQLFormatContext,
): string | undefined => {
  const objectId = context.objectIdByNameSingular[objectNameSingular];

  if (!objectId) {
    return undefined;
  }

  const flatObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
    flatEntityId: objectId,
    flatEntityMaps: context.flatObjectMetadataMaps,
  });

  if (!flatObjectMetadata) {
    return undefined;
  }

  for (const fieldId of flatObjectMetadata.fieldIds) {
    const fieldMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: fieldId,
      flatEntityMaps: context.flatFieldMetadataMaps,
    });

    if (!fieldMetadata || fieldMetadata.name !== fieldName) {
      continue;
    }

    if (!isMorphOrRelationFlatFieldMetadata(fieldMetadata)) {
      return undefined;
    }

    const targetObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: fieldMetadata.relationTargetObjectMetadataId,
      flatEntityMaps: context.flatObjectMetadataMaps,
    });

    return targetObjectMetadata?.nameSingular;
  }

  return undefined;
};

const formatRecord = (
  record: Record<string, unknown>,
  selectedFields: Record<string, object>,
  objectNameSingular: string,
  hint: StructuralHint,
  context: GraphQLFormatContext,
): Record<string, unknown> => {
  const formatted: Record<string, unknown> = {};

  for (const [key, subFields] of Object.entries(selectedFields)) {
    if (key === '__typename') {
      formatted.__typename =
        record.__typename ?? deriveTypeName(objectNameSingular, hint);
      continue;
    }

    if (!(key in record) || record[key] === undefined) {
      formatted[key] = null;
      continue;
    }

    const value = record[key];

    const hasNestedFields =
      subFields &&
      typeof subFields === 'object' &&
      Object.keys(subFields).length > 0;

    if (!hasNestedFields || value === null) {
      formatted[key] = value;
      continue;
    }

    const structuralChildHint = STRUCTURAL_KEYS_TO_HINT[key];

    if (structuralChildHint) {
      formatted[key] = formatValue(
        value,
        subFields as Record<string, object>,
        objectNameSingular,
        structuralChildHint,
        context,
      );
      continue;
    }

    const targetObjectName = findRelationTargetObjectName(
      objectNameSingular,
      key,
      context,
    );

    if (targetObjectName) {
      const childHint = Array.isArray(value) ? 'connection' : 'node';

      formatted[key] = formatValue(
        value,
        subFields as Record<string, object>,
        targetObjectName,
        childHint,
        context,
      );
      continue;
    }

    // Composite or unknown nested field — recurse without typename support
    formatted[key] = formatValue(
      value,
      subFields as Record<string, object>,
      objectNameSingular,
      hint,
      context,
    );
  }

  return formatted;
};

const formatValue = (
  value: unknown,
  selectedFields: Record<string, object>,
  objectNameSingular: string,
  hint: StructuralHint,
  context: GraphQLFormatContext,
): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      formatValue(item, selectedFields, objectNameSingular, hint, context),
    );
  }

  if (typeof value === 'object') {
    return formatRecord(
      value as Record<string, unknown>,
      selectedFields,
      objectNameSingular,
      hint,
      context,
    );
  }

  return value;
};

export const graphQLFormatResultFromSelectedFields = (
  result: unknown,
  selectedFields: Record<string, object>,
  objectNameSingular: string,
  context: GraphQLFormatContext,
): unknown => {
  if (result === null || result === undefined || typeof result !== 'object') {
    return result;
  }

  const hint = inferStructuralHint(selectedFields);

  if (Array.isArray(result)) {
    return result.map((item) =>
      formatValue(item, selectedFields, objectNameSingular, hint, context),
    );
  }

  return formatRecord(
    result as Record<string, unknown>,
    selectedFields,
    objectNameSingular,
    hint,
    context,
  );
};
