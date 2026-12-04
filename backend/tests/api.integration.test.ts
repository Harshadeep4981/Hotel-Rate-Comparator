import { afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import { createServer, type Server } from "node:http";
import { app } from "../src/server.js";
import { fetchSupplier } from "../src/temporal/activities.js";
let server: Server;
let base = "";
const futureDates = () => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 2);
  const checkIn = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() + 1);
  return { checkIn, checkOut: date.toISOString().slice(0, 10) };
};
describe("supplier HTTP integration", () => {
  afterAll(async () => {
    if (server)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    delete process.env.SUPPLIER_A_BASE_URL;
  });
  it("serves the mock supplier contract over HTTP", async () => {
    const response = await request(app)
      .get("/supplierA/hotels")
      .query({ city: "London", ...futureDates() })
      .expect(200);
    expect(response.body.hotels[0]).toMatchObject({
      hotelId: "london-2",
      name: expect.any(String),
      price: expect.any(Number),
    });
  });
  it("calls the actual HTTP endpoint from the Temporal activity adapter", async () => {
    server = createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Missing test server address");
    base = `http://127.0.0.1:${address.port}/supplierA/hotels`;
    process.env.SUPPLIER_A_BASE_URL = base;
    const result = await fetchSupplier("A", {
      city: "Paris",
      ...futureDates(),
      searchId: "http-test",
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].hotelId).toBe("paris-2");
  });
  it("rejects malformed hotel search input", async () => {
    await request(app)
      .post("/api/search-hotels")
      .send({ city: "", checkIn: "yesterday" })
      .expect(400);
  });
  it.each([
    { query: { city: "London" }, label: "missing dates" },
    { query: { city: "London", checkIn: "2000-01-01", checkOut: "2000-01-02" }, label: "past check-in" },
    { query: { city: "London", checkIn: "2030-02-30", checkOut: "2030-03-01" }, label: "invalid calendar date" },
    { query: { city: "London", checkIn: "2030-04-01", checkOut: "2030-04-01" }, label: "equal dates" },
    { query: { city: "London", checkIn: "2030-04-02", checkOut: "2030-04-01" }, label: "reversed dates" },
    { query: { city: "Atlantis", checkIn: "2030-04-01", checkOut: "2030-04-02" }, label: "unsupported destination" },
  ])("rejects supplier input: $label", async ({ query }) => {
    for (const supplier of ["A", "B"])
      await request(app).get(`/supplier${supplier}/hotels`).query(query).expect(400);
  });  it("returns supplier hotel data for valid future dates on both endpoints", async () => {
    for (const supplier of ["A", "B"]) {
      const response = await request(app)
        .get(`/supplier${supplier}/hotels`)
        .query({ city: "Mumbai", ...futureDates() })
        .expect(200);
      expect(response.body.hotels.length).toBeGreaterThan(0);
    }
  });
});


