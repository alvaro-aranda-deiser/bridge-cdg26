/** Contracts between the Custom UI and the access resolvers. Dates travel as ISO strings. */

export interface GroupDto {
  readonly id: string;
  readonly name: string;
}

export interface AccessPolicyDto {
  /** Members of these groups are Bridge admins. */
  readonly adminGroups: GroupDto[];
  /** Members of these groups can use Bridge as users. */
  readonly userGroups: GroupDto[];
  readonly updatedBy?: string;
  readonly updatedAt?: string;
}

export interface SetAccessPolicyRequest {
  readonly adminGroups: GroupDto[];
  readonly userGroups: GroupDto[];
}

export interface SearchGroupsRequest {
  readonly query: string;
}
