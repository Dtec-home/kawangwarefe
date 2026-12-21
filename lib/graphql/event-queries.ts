import { gql } from "@apollo/client";

export const GET_ALL_EVENTS = gql`
  query GetAllEvents($upcoming: Boolean, $limit: Int) {
    events(upcoming: $upcoming, limit: $limit) {
      id
      title
      description
      eventDate
      eventTime
      location
      registrationLink
      isActive
      featuredImageUrl
      isPayable
      category {
        id
        name
      }
      purpose {
        id
        name
      }
      suggestedAmount
      displayOrder
      requiresRegistration
      registrationCount
      createdAt
      updatedAt
    }
  }
`;

/**
 * Admin list (MP-11 F.10): every event, past and inactive included, in the
 * order the reorder mutation saves. Content admin or admin only. The public
 * `events` query hides inactive and past events.
 */
export const GET_ADMIN_EVENTS = gql`
  query AdminEvents {
    adminEvents {
      id
      title
      description
      eventDate
      eventTime
      location
      registrationLink
      isActive
      featuredImageUrl
      isPayable
      category {
        id
        name
      }
      purpose {
        id
        name
      }
      suggestedAmount
      displayOrder
      requiresRegistration
      registrationCount
      createdAt
      updatedAt
    }
  }
`;

export const GET_EVENT = gql`
  query GetEvent($id: ID!) {
    event(id: $id) {
      id
      title
      description
      eventDate
      eventTime
      location
      registrationLink
      isActive
      featuredImageUrl
      isPayable
      category {
        id
        name
      }
      purpose {
        id
        name
      }
      suggestedAmount
      displayOrder
      requiresRegistration
      registrationCount
      createdAt
      updatedAt
    }
  }
`;

export const EVENT_GIVING_SUMMARY = gql`
  query EventGivingSummary($eventId: ID!) {
    eventGivingSummary(eventId: $eventId) {
      totalAmount
      contributionCount
    }
  }
`;

export const EVENT_REGISTRATIONS = gql`
  query EventRegistrations($eventId: ID!) {
    eventRegistrations(eventId: $eventId) {
      id
      guestName
      guestPhone
      status
      registeredAt
      member {
        id
        fullName
      }
    }
  }
`;
