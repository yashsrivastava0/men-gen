// each test file takes its own set of the computer's build places (machine.builds_max): a real build beside the tests,
// or a test file running beside this one, is not in its way
process.env.MDE_BUILD_SLOTS = `tests-${process.pid}`;
