-- Lua half of rig_parity.mjs: runs pose_lib.lua's L.rig on the poses/bodies the JS half wrote, and compares every joint
-- with what live.js produced. Run by rig_parity.mjs via `aseprite --batch --script`; do not run it by hand.
--   --script-param data=<parity_data.lua>   --script-param lib=<.../aseprite/pose_lib.lua>
local P = app.params
local lib = dofile(P.lib)
local D = dofile(P.data)
local TOL = 1e-6
local function get(T, path)
  local v = T
  for key in path:gmatch("[^.]+") do if v == nil then return nil end; v = v[tonumber(key) or key] end
  return v
end
local bad, checked, worst = {}, 0, 0
for _, c in ipairs(D.cases) do
  local T = lib.rig(D.bodies[c.body], c.pose)
  for _, e in ipairs(c.expect) do
    local got = get(T, e[1]); checked = checked + 1
    if got == nil then bad[#bad + 1] = c.name .. " " .. e[1] .. ": missing in Lua"
    else
      local d = math.abs(got - e[2]); if d > worst then worst = d end
      if d > TOL then bad[#bad + 1] = string.format("%s %s: lua %.9f js %.9f", c.name, e[1], got, e[2]) end
    end
  end
end
print(string.format("PARITY cases=%d values=%d worstDiff=%.3g failures=%d", #D.cases, checked, worst, #bad))
for i = 1, math.min(#bad, 20) do print("  " .. bad[i]) end
if #bad > 0 then os.exit(1) end
