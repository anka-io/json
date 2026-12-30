import { describe, expect, it } from 'vitest';
import { generateTypesFromJson, SAMPLE_TYPES_JSON } from './generator';

describe('JSON to TypeScript / Go / Java Code Generator', () => {
  it('generates TypeScript interfaces with merged optional array fields', () => {
    const res = generateTypesFromJson(SAMPLE_TYPES_JSON, {
      language: 'typescript',
      rootName: 'UserPayload',
    });

    expect(res.ok).toBe(true);
    expect(res.filename).toBe('UserPayload.ts');
    expect(res.typeCount).toBe(3); // UserPayload, Profile, Project
    expect(res.code).toContain('export interface UserPayload {');
    expect(res.code).toContain('user_id: number;');
    expect(res.code).toContain('deleted_at: null;');
    expect(res.code).toContain('export interface Project {');
    expect(res.code).toContain('homepage?: string;');
  });

  it('supports TypeScript type aliases, readonly, and optionalAll', () => {
    const res = generateTypesFromJson('{"a": 1, "b-key": "hi"}', {
      language: 'typescript',
      rootName: 'Demo',
      tsUseTypeAlias: true,
      tsReadonly: true,
      tsOptionalAll: true,
      tsExport: false,
    });

    expect(res.ok).toBe(true);
    expect(res.code).toContain('type Demo = {');
    expect(res.code).toContain('readonly a?: number;');
    expect(res.code).toContain('readonly "b-key"?: string;');
  });

  it('infers exact int64 in Go for 64-bit snowflake IDs and float64 for decimals', () => {
    const res = generateTypesFromJson(SAMPLE_TYPES_JSON, {
      language: 'go',
      rootName: 'UserPayload',
    });

    expect(res.ok).toBe(true);
    expect(res.filename).toBe('userpayload.go');
    expect(res.code).toContain('UserId int64 `json:"user_id"`');
    expect(res.code).toContain('Score float64 `json:"score"`');
    expect(res.code).toContain('Id int `json:"id"`');
    expect(res.code).toContain('Homepage *string `json:"homepage,omitempty"`');
  });

  it('infers Long, Double, Jackson @JsonProperty, and Java 17 records accurately', () => {
    const res = generateTypesFromJson(SAMPLE_TYPES_JSON, {
      language: 'java',
      rootName: 'UserPayload',
      javaStyle: 'record',
      javaJackson: true,
    });

    expect(res.ok).toBe(true);
    expect(res.filename).toBe('UserPayload.java');
    expect(res.code).toContain('import com.fasterxml.jackson.annotation.JsonProperty;');
    expect(res.code).toContain('import java.util.List;');
    expect(res.code).toContain('public record UserPayload(');
    expect(res.code).toContain('@JsonProperty("user_id") Long userId');
    expect(res.code).toContain('Double score');
    expect(res.code).toContain('List<Project> projects');
  });

  it('supports Java class with Lombok @Data and POJO getter/setter fallback', () => {
    const lombokRes = generateTypesFromJson('{"user_name": "Bob"}', {
      language: 'java',
      rootName: 'Account',
      javaStyle: 'class',
      javaLombok: true,
    });
    expect(lombokRes.code).toContain('@Data');
    expect(lombokRes.code).toContain('private String userName;');

    const pojoRes = generateTypesFromJson('{"user_name": "Bob"}', {
      language: 'java',
      rootName: 'Account',
      javaStyle: 'class',
      javaLombok: false,
    });
    expect(pojoRes.code).toContain('public String getUserName()');
    expect(pojoRes.code).toContain('public void setUserName(String userName)');
  });

  it('returns exact syntax error on malformed JSON', () => {
    const res = generateTypesFromJson('{"a": 1,}', { language: 'typescript', rootName: 'Root' });
    expect(res.ok).toBe(false);
    expect(res.error?.line).toBe(1);
  });

  it('propagates goOmitEmpty into nested inline Go structs', () => {
    const res = generateTypesFromJson('{"meta":{"author":"Alice"}}', {
      language: 'go',
      rootName: 'Doc',
      goInlineStructs: true,
      goOmitEmpty: true,
    });
    expect(res.ok).toBe(true);
    expect(res.code).toContain('Author string `json:"author,omitempty"`');
  });

  it('matches Java filename to the primary public type when root JSON is an array of objects', () => {
    const res = generateTypesFromJson('[{"id":1}]', {
      language: 'java',
      rootName: 'Users',
      javaStyle: 'record',
    });
    expect(res.ok).toBe(true);
    expect(res.filename).toBe('User.java');
    expect(res.code).toContain('public record User(');
  });
});
