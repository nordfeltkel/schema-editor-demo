// Sample schema for the demo. Field names follow the open-source XDM standard
// (Experience Data Model); the structure mirrors Kelli's Figma Make prototype.

export type DataType = "Object" | "String" | "Integer" | "Number" | "Boolean" | "Date" | "DateTime" | "Array";

export interface FieldNode {
  /** Stable id: the field's path of names, e.g. "person/name/firstName". */
  id: string;
  name: string;
  /** Type label shown in the tree, e.g. "String" or an object type like "PersonName". */
  type: string;
  kind: "object" | "scalar";
  fieldGroup: string;
  displayName?: string;
  description?: string;
  isArray?: boolean;
  owner?: string;
  created?: string;
  modified?: string;
  /** Added during this session (custom field). */
  isNew?: boolean;
  children?: FieldNode[];
}

export interface FieldGroup {
  id: string;
  label: string;
  /** The schema's class is listed with the groups but behaves like one. */
  isClass?: boolean;
  /** Standard groups are locked: their fields can't be edited, and new fields can't be assigned to them. */
  locked: boolean;
}

export const FIELD_GROUPS: FieldGroup[] = [
  { id: "XDM Individual Profile", label: "XDM Individual Profile", isClass: true, locked: true },
  { id: "Loyalty Details", label: "Loyalty Details", locked: false },
  { id: "Personal Contact Details", label: "Personal Contact Details", locked: true },
  { id: "Demographic Details", label: "Demographic Details", locked: true },
];

export const DATA_TYPES: DataType[] = ["Object", "String", "Integer", "Number", "Boolean", "Date", "DateTime", "Array"];

/** Custom fields live under the organization's namespace, as they do in XDM. */
export const TENANT = "_customerProfile";
export const CURRENT_USER = "kelli@example.com";
const SEEDED = "2024-12-08T18:53:00";

export interface SchemaMeta {
  name: string;
  description: string;
  enabledForProfile: boolean;
  className: string;
  owner: string;
  created: string;
  modified: string;
  datasets: number;
}

export const INITIAL_META: SchemaMeta = {
  name: "Customer Profile",
  description: "",
  enabledForProfile: true,
  className: "XDM Individual Profile",
  owner: "Customer",
  created: SEEDED,
  modified: SEEDED,
  datasets: 24,
};

/** Identities are listed under the field group that defines them (shown in the composition panel). */
export const IDENTITIES = [
  { label: "Primary Identity", value: "LoyaltyId", group: "Loyalty Details" },
  { label: "Identity", value: "id", group: "Personal Contact Details" },
];

export const RELATIONSHIPS = ["favoriteProduct"];

export const REQUIRED_FIELDS = {
  total: 132,
  sample: [
    "commerce.saveForLaters.value",
    "commerce.purchases.value",
    "commerce.productViews.value",
    "commerce.productListViews.value",
    "commerce.productListRemovals.value",
  ],
};

// ---- compact builders -------------------------------------------------------
type Spec = [name: string, type: string, group: string, children?: Spec[]];
const PCD = "Personal Contact Details";
const DEM = "Demographic Details";
const LOY = "Loyalty Details";
const CLS = "XDM Individual Profile";

const OBJECT_TYPES = new Set(["Object", "Array"]);
function build(spec: Spec, parentId: string): FieldNode {
  const [name, type, group, children] = spec;
  const id = parentId ? `${parentId}/${name}` : name;
  const kind = children || OBJECT_TYPES.has(type) ? "object" : "scalar";
  return {
    id,
    name,
    type,
    kind,
    fieldGroup: group,
    owner: CURRENT_USER,
    created: SEEDED,
    modified: SEEDED,
    ...(children ? { children: children.map((c) => build(c, id)) } : {}),
  };
}
const leaves = (group: string, list: [string, string][]): Spec[] => list.map(([n, t]) => [n, t, group]);
const status = (group: string, reasonGroup = group): Spec[] => [
  ["status", "String", group],
  ["statusReason", "String", reasonGroup],
];

const SPEC: Spec[] = [
  ["identityMap", "IdentityMap", PCD, [
    ["email", "Array", PCD, leaves(PCD, [["id", "String"], ["primary", "Boolean"]])],
    ["phone", "Array", PCD, leaves(PCD, [["id", "String"], ["primary", "Boolean"]])],
  ]],
  ["person", "Person", DEM, [
    ["name", "PersonName", DEM, leaves(DEM, [["firstName", "String"], ["lastName", "String"], ["middleName", "String"], ["courtesyTitle", "String"], ["fullName", "String"]])],
    ...leaves(DEM, [["createDate", "DateTime"], ["birthDay", "Integer"], ["birthMonth", "Integer"], ["birthYear", "Integer"], ["birthDate", "Date"], ["birthDayAndMonth", "String"], ["gender", "String"]]),
  ]],
  ["homeAddress", "Address", PCD, [
    ["schema", "GeoCoordinates", PCD, leaves(PCD, [["description", "String"], ["latitude", "Number"], ["longitude", "Number"], ["elevation", "Number"]])],
    ["_repo", "Repository", PCD, leaves(PCD, [["createDate", "DateTime"], ["lastModifiedDate", "DateTime"]])],
    ...leaves(PCD, [
      ["_id", "String"], ["line1", "String"], ["stateProvince", "String"], ["city", "String"], ["postalCode", "String"],
      ["dmaID", "Integer"], ["msaID", "Integer"], ["repositoryCreatedBy", "String"], ["repositoryLastModifiedBy", "String"],
      ["createdByBatchID", "String"], ["modifiedByBatchID", "String"], ["primary", "Boolean"], ["label", "String"],
      ["street1", "String"], ["street2", "String"], ["street3", "String"], ["street4", "String"], ["region", "String"],
      ["postOfficeBox", "String"], ["country", "String"],
    ]),
    ...status(PCD, LOY),
    ["lastVerifiedDate", "Date", PCD],
  ]],
  ["personalEmail", "EmailAddress", PCD, [
    ...leaves(PCD, [["primary", "Boolean"], ["address", "String"], ["label", "String"], ["type", "String"]]),
    ...status(PCD, LOY),
  ]],
  ["homePhone", "PhoneNumber", PCD, [
    ...leaves(PCD, [["primary", "Boolean"], ["number", "String"], ["extension", "String"]]),
    ...status(PCD),
    ["validity", "String", PCD],
  ]],
  ["mobilePhone", "PhoneNumber", PCD, [
    ...leaves(PCD, [["primary", "Boolean"], ["number", "String"], ["extension", "String"]]),
    ...status(PCD),
    ["validity", "String", PCD],
  ]],
  ...leaves(CLS, [["_id", "String"], ["repositoryCreatedBy", "String"], ["repositoryLastModifiedBy", "String"], ["createdByBatchId", "String"], ["modifiedByBatchId", "Integer"]]),
];

export const INITIAL_FIELDS: FieldNode[] = SPEC.map((s) => build(s, ""));
