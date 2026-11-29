
import { api } from "./api";

// ======================================================
// TYPES
// ======================================================

export interface PharmacyBranding {
  primaryColor: string;
  secondaryColor: string;
  tagline?: string;
  favicon?: string;
}

export interface Pharmacy {
  _id: string;
  uuid: string;
  name: string;
  phone_number?: string;
  email?: string;
  address?: string;
  registration_number?: string;
  kra_pin?: string;
  logo?: string;
  website?: string;
  currency: string;
  timezone: string;
  branding: PharmacyBranding;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PharmacyBranch {
  _id: string;
  branchName: string;
  uuid: string;
  pharmacy: string;
  phone_number?: string;
  address?: string;
  isDeleted?: boolean;
  createdAt?: string;
}

export interface PharmacyStaff {
  _id: string;
  name: string;
  username: string;
  phone_number: string;
  email?: string;
  role: string;
  status: "active" | "on-leave" | "inactive";
  branch?: string;
  createdAt?: string;
}

export interface PharmacyStatistics {
  totalBranches: number;
  totalStaff: number;
  activeStaff: number;
  inactiveStaff: number;
}

export interface PharmacyDetailsResponse {
  success: boolean;
  data: {
    pharmacy: Pharmacy;
    branches: PharmacyBranch[];
    staff: PharmacyStaff[];
    statistics: PharmacyStatistics;
  };
  message?: string;
}

export interface PharmacyResponse {
  success: boolean;
  data: Pharmacy;
  message?: string;
}

export interface UpdatePharmacyPayload {
  name?: string;
  phone_number?: string;
  email?: string;
  address?: string;
  registration_number?: string;
  kra_pin?: string;
  logo?: string;
  website?: string;
  branding?: Partial<PharmacyBranding>;
}

export interface PharmacyAdminInput {
  name: string;
  username: string;
  phone_number: string;
  email?: string;
  password: string;
}

export interface PharmacyRegistrationPayload {
  name: string;
  phone_number: string;
  email?: string;
  address: string;
  registration_number?: string;
  kra_pin?: string;
  logo?: string;
  website?: string;
  currency?: string;
  timezone?: string;
  branding?: Partial<PharmacyBranding>;

  settings?: {
    tax_enabled?: boolean;
    tax_rate?: number;
    low_stock_alerts?: boolean;
    expiry_alerts?: boolean;
    pending_order_alerts?: boolean;
  };

  admin: PharmacyAdminInput;
}

export interface PharmacyListResponse {
  success: boolean;
  data: Pharmacy[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PharmacyRegistrationResponse {
  success: boolean;
  message: string;
  data: {
    pharmacy: Pharmacy;
    branch: PharmacyBranch;
    administrator: {
      _id?: string;
      name: string;
      username: string;
      role: string;
    };
  };
}

// ======================================================
// PHARMACY API
// ======================================================

export const pharmacyApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // --------------------------------------------------
    // TENANT PHARMACY
    // --------------------------------------------------

    getMyPharmacy: builder.query<PharmacyResponse, void>({
      query: () => "/pharmacies/my-pharmacy",
      providesTags: ["Pharmacy"],
    }),

    updateMyPharmacy: builder.mutation<
      PharmacyResponse,
      UpdatePharmacyPayload
    >({
      query: (body) => ({
        url: "/pharmacies/my-pharmacy",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Pharmacy"],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: LIST PHARMACIES
    // --------------------------------------------------

    getPharmacies: builder.query<
      PharmacyListResponse,
      {
        page?: number;
        limit?: number;
        search?: string;
      } | void
    >({
      query: (params) => ({
        url: "/pharmacies",
        params: params || undefined,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map((pharmacy) => ({
                type: "Pharmacy" as const,
                id: pharmacy._id,
              })),
              { type: "Pharmacy" as const, id: "LIST" },
            ]
          : [{ type: "Pharmacy" as const, id: "LIST" }],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: PHARMACY DETAILS
    // --------------------------------------------------

    getPharmacyByUuid: builder.query<
      PharmacyDetailsResponse,
      string
    >({
      query: (uuid) => `/pharmacies/${uuid}`,
      providesTags: (result, error, uuid) => [
        { type: "Pharmacy", id: uuid },
      ],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: REGISTER PHARMACY
    // --------------------------------------------------

    registerPharmacy: builder.mutation<
      PharmacyRegistrationResponse,
      PharmacyRegistrationPayload
    >({
      query: (body) => ({
        url: "/pharmacies/register",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "Pharmacy", id: "LIST" },
      ],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: UPDATE PHARMACY
    // --------------------------------------------------

    updatePharmacy: builder.mutation<
      PharmacyResponse,
      {
        uuid: string;
        data: UpdatePharmacyPayload;
      }
    >({
      query: ({ uuid, data }) => ({
        url: `/pharmacies/${uuid}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: (result, error, { uuid }) => [
        { type: "Pharmacy", id: uuid },
        { type: "Pharmacy", id: "LIST" },
      ],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: DEACTIVATE PHARMACY
    // --------------------------------------------------

    deactivatePharmacy: builder.mutation<
      PharmacyResponse,
      string
    >({
      query: (uuid) => ({
        url: `/pharmacies/${uuid}/deactivate`,
        method: "PATCH",
      }),
      invalidatesTags: (result, error, uuid) => [
        { type: "Pharmacy", id: uuid },
        { type: "Pharmacy", id: "LIST" },
      ],
    }),

    // --------------------------------------------------
    // PLATFORM ADMIN: PERMANENTLY DELETE PHARMACY
    // --------------------------------------------------

    deletePharmacy: builder.mutation<
      { success: boolean; message: string },
      string
    >({
      query: (uuid) => ({
        url: `/pharmacies/${uuid}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, uuid) => [
        { type: "Pharmacy", id: uuid },
        { type: "Pharmacy", id: "LIST" },
      ],
    }),
  }),

  overrideExisting: false,
});

// ======================================================
// GENERATED HOOKS
// ======================================================

export const {
  useGetMyPharmacyQuery,
  useUpdateMyPharmacyMutation,

  useGetPharmaciesQuery,
  useGetPharmacyByUuidQuery,

  useRegisterPharmacyMutation,
  useUpdatePharmacyMutation,
  useDeactivatePharmacyMutation,
  useDeletePharmacyMutation,
} = pharmacyApi;
