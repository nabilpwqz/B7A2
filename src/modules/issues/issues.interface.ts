export type IssueType = 'bug' | 'feature_request';
export type IssueStatus = 'open' | 'in_progress' | 'resolved';

export interface IIssue {
  id: number;
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  reporter_id: number;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface IReporterSummary {
  id: number;
  name: string;
  role: string;
}

export interface IIssueWithReporter {
  id: number;
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  reporter: IReporterSummary;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface ICreateIssueInput {
  title: string;
  description: string;
  type: IssueType;
}

export interface IUpdateIssueInput {
  title?: string;
  description?: string;
  type?: IssueType;
  status?: IssueStatus;
}

export interface IGetIssuesQuery {
  sort?: 'newest' | 'oldest';
  type?: IssueType;
  status?: IssueStatus;
}

