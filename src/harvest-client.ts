import axios, { AxiosInstance } from "axios";

export interface TimeEntry {
  id: number;
  spent_date: string;
  hours: number;
  notes: string;
  project: {
    id: number;
    name: string;
    code: string;
  };
  task: {
    id: number;
    name: string;
  };
  user: {
    id: number;
    name: string;
  };
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
  is_billable: boolean;
  client: {
    id: number;
    name: string;
  };
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  name: string;
  is_active: boolean;
  is_default: boolean;
  default_hourly_rate: number;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  telephone: string;
  timezone: string;
  has_access_to_all_future_projects: boolean;
  is_contractor: boolean;
  is_admin: boolean;
  is_project_manager: boolean;
  can_see_rates: boolean;
  can_create_projects: boolean;
  can_create_invoices: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateTimeEntryParams {
  project_id: number;
  task_id: number;
  spent_date: string;
  hours: number;
  notes?: string;
}

export interface UpdateTimeEntryParams {
  hours?: number;
  notes?: string;
  project_id?: number;
  task_id?: number;
  spent_date?: string;
}

export class HarvestClient {
  private client: AxiosInstance;

  constructor(accountId: string, accessToken: string) {
    this.client = axios.create({
      baseURL: "https://api.harvestapp.com/v2",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Harvest-Account-ID": accountId,
        "Content-Type": "application/json",
        "User-Agent": "Harvest MCP Server (contact@example.com)",
      },
    });
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get("/users/me");
    return response.data;
  }

  async getTimeEntries(
    fromDate?: string,
    toDate?: string
  ): Promise<TimeEntry[]> {
    const params: any = {};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    const response = await this.client.get("/time_entries", { params });
    return response.data.time_entries;
  }

  async createTimeEntry(params: CreateTimeEntryParams): Promise<TimeEntry> {
    const response = await this.client.post("/time_entries", params);
    return response.data;
  }

  async updateTimeEntry(
    id: string,
    params: UpdateTimeEntryParams
  ): Promise<TimeEntry> {
    const response = await this.client.patch(`/time_entries/${id}`, params);
    return response.data;
  }

  async deleteTimeEntry(id: string): Promise<void> {
    await this.client.delete(`/time_entries/${id}`);
  }

  async getProjects(): Promise<Project[]> {
    const response = await this.client.get("/users/me/project_assignments");
    return response.data.project_assignments.map((assignment: any) => ({
      ...assignment.project,
      client: assignment.client || { id: 0, name: "Unknown" },
    }));
  }

  async getTasks(projectId: number): Promise<Task[]> {
    const response = await this.client.get("/users/me/project_assignments");
    const assignment = response.data.project_assignments.find(
      (assignment: any) => assignment.project.id === projectId
    );

    if (!assignment) {
      throw new Error(
        `Project with ID ${projectId} not found in user assignments`
      );
    }

    return assignment.task_assignments.map(
      (taskAssignment: any) => taskAssignment.task
    );
  }

  async getProject(id: number): Promise<Project> {
    const response = await this.client.get(`/projects/${id}`);
    return response.data;
  }

  async getTask(id: number): Promise<Task> {
    const response = await this.client.get(`/tasks/${id}`);
    return response.data;
  }
}
