import { Test, TestingModule } from "@nestjs/testing";
import { DatabaseService } from "./services/database.service";

describe("DatabaseService", () => {
  let service: DatabaseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DatabaseService],
    }).compile();

    service = module.get<DatabaseService>(DatabaseService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("should have a database instance", () => {
    expect(service.db).toBeDefined();
  });

  it("should be able to perform health check", async () => {
    const health = await service.checkHealth();
    expect(health).toHaveProperty("status");
  });
});
