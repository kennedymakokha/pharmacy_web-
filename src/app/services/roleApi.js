import { api } from "./api";

export const roleApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getRoles: builder.query({
      query: () => ({
        url: "/roles",
        method: "GET",
      }),
      providesTags: ["Role"],
    }),

    updateRolePermissions: builder.mutation({
      query: ({ roleKey, permissions }) => ({
        url: `/roles/${roleKey}`,
        method: "PUT",
        body: { permissions },
      }),
      invalidatesTags: ["Role"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRolesQuery,
  useUpdateRolePermissionsMutation,
} = roleApi;
